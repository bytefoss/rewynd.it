/**
 * Orchestrates parsing of a whole export from any file source (zip VFS in the worker,
 * or an in-memory map in tests). Never throws for a single bad file: errors go to the import report.
 */
import { computeCapabilities, emptyExport, type ExportData, type ImportReportFile, type UserRef } from '../model';
import { matchParser } from './aliases';
import { parseMetaJson } from './fixMetaText';
import { PARSERS, detectMe, genericSections, mergePostMeta, mergeThreads, type RawThreadPart } from './parsers';
import { parseHtmlConnections } from './html';

export interface FileSource {
  /** Normalized paths of every entry. */
  paths: string[];
  readText(path: string): Promise<string>;
  sources: string[];
}

export interface Progress {
  stage: string;
  done: number;
  total: number;
  /** 0..1 overall */
  fraction: number;
}

const MEDIA_EXT = /\.(jpe?g|png|webp|gif|heic|avif|mp4|mov|webm|m4v|ogg|mp3|m4a|aac|wav|opus|srt|vtt)$/i;
// Files we intentionally don't show (binary-ish or noise); still listed in the report as skipped.
const SKIP = /(^|\/)(device_camera_effects_support|your_link_history_settings)\.json$/i;

export async function buildExport(src: FileSource, onProgress?: (p: Progress) => void): Promise<ExportData> {
  const t0 = performance.now();
  const d = emptyExport();
  const files: ImportReportFile[] = [];
  const json = src.paths.filter((p) => p.toLowerCase().endsWith('.json'));
  const html = src.paths.filter((p) => p.toLowerCase().endsWith('.html'));
  const media = src.paths.filter((p) => MEDIA_EXT.test(p));
  d.report.sources = src.sources;
  d.report.totalEntries = src.paths.length;
  d.report.mediaEntries = media.length;
  d.report.format = json.length && html.length ? 'mixed' : json.length ? 'json' : html.length ? 'html' : 'unknown';

  const threadFiles = json.filter((p) => matchParser(p) === 'messageThread');
  const otherFiles = json.filter((p) => matchParser(p) !== 'messageThread');
  const total = otherFiles.length + threadFiles.length + 1;
  let done = 0;
  const report = (stage: string, i = done, n = total) =>
    onProgress?.({ stage, done: i, total: n, fraction: Math.min(1, done / total) });

  // Parse "personal" first so later steps (e.g. "me" detection) can use the profile name.
  otherFiles.sort((a, b) => Number(matchParser(b) === 'personal') - Number(matchParser(a) === 'personal'));

  for (const path of otherFiles) {
    const id = matchParser(path);
    report(`Parsing ${path.split('/').pop()}`);
    try {
      if (SKIP.test(path)) {
        files.push({ path, status: 'skipped', message: 'Not useful for insights' });
      } else {
        const parsed = parseMetaJson(await src.readText(path));
        if (id && id !== 'messageThread') {
          const n = PARSERS[id](parsed, d, path);
          files.push({ path, status: 'parsed', parser: id, records: n });
        } else {
          const sections = genericSections(parsed, path);
          if (sections.length) {
            d.about.facts.push(...sections);
            files.push({ path, status: 'parsed', parser: 'generic', records: sections.length });
          } else {
            files.push({ path, status: 'unrecognized', message: 'No readable records' });
          }
        }
      }
    } catch (e) {
      files.push({ path, status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
    done++;
    if (done % 8 === 0) await yieldToEventLoop();
  }

  // Messages: group message_N.json parts per thread folder.
  const parts: RawThreadPart[] = [];
  const folders = new Set(threadFiles.map((p) => p.slice(0, p.lastIndexOf('/'))));
  let ti = 0;
  for (const path of threadFiles) {
    ti++;
    report(`Parsing messages ${Math.min(ti, folders.size)}/${folders.size}`, ti, threadFiles.length);
    try {
      const parsed = parseMetaJson(await src.readText(path));
      const folder = path.slice(0, path.lastIndexOf('/'));
      parts.push({ folder, isRequest: /\/message_requests\//.test(path) || /\/filtered_threads\//.test(path), json: parsed });
      files.push({ path, status: 'parsed', parser: 'messageThread' });
    } catch (e) {
      files.push({ path, status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
    done++;
    if (done % 8 === 0) await yieldToEventLoop();
  }

  // HTML fallback (best-effort followers / following).
  if (html.length) {
    for (const path of html) {
      const base = path.split('/').pop()!.toLowerCase();
      const isFollowers = /^followers(_\d+)?\.html$/.test(base);
      const isFollowing = /^following(_\d+)?\.html$/.test(base);
      if (!isFollowers && !isFollowing) {
        files.push({ path, status: 'skipped', message: 'HTML export file — re-request your export in JSON format' });
        continue;
      }
      try {
        const list = parseHtmlConnections(await src.readText(path));
        (isFollowers ? d.connections.followers : d.connections.following).push(...list);
        files.push({ path, status: 'parsed', parser: isFollowers ? 'followers(html)' : 'following(html)', records: list.length });
      } catch (e) {
        files.push({ path, status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    }
    d.report.warnings.push('This export is (partly) in HTML format. Only followers and following could be read. Re-request it in JSON format for full insights.');
  }

  report('Building insights');
  const threads = mergeThreads(parts);
  d.messages.threads = threads.filter((t) => !t.isRequest);
  d.messages.requests = threads.filter((t) => t.isRequest);
  d.messages.me = detectMe(d.messages.threads.length ? d.messages.threads : threads, d.profile?.name);
  mergePostMeta(d);

  // De-duplicate and sort connection lists (multi-part files / multi-zip merges can overlap).
  for (const key of Object.keys(d.connections) as (keyof typeof d.connections)[]) {
    d.connections[key] = dedupeUsers(d.connections[key]);
  }
  d.content.posts.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  d.content.other.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  d.security.events.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  d.comments.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  d.contacts.sort((a, b) => a.name.localeCompare(b.name));

  for (const p of media) files.push({ path: p, status: 'media' });
  const knownJson = new Set(json);
  for (const p of src.paths) {
    if (!knownJson.has(p) && !MEDIA_EXT.test(p) && !p.toLowerCase().endsWith('.html')) {
      files.push({ path: p, status: 'skipped', message: 'Unsupported file type' });
    }
  }
  if (!json.length && !html.length) d.report.warnings.push('No Instagram data files were found in this archive.');

  d.report.files = files;
  d.capabilities = computeCapabilities(d);
  d.report.durationMs = Math.round(performance.now() - t0);
  onProgress?.({ stage: 'Done', done: total, total, fraction: 1 });
  return d;
}

export function dedupeUsers(list: UserRef[]): UserRef[] {
  const m = new Map<string, UserRef>();
  for (const u of list) {
    const prev = m.get(u.username);
    if (!prev) m.set(u.username, u);
    else
      m.set(u.username, {
        ...prev,
        ...u,
        ts: prev.ts && u.ts ? Math.min(prev.ts, u.ts) : (prev.ts ?? u.ts),
        name: prev.name ?? u.name,
      });
  }
  return [...m.values()].sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
}

const yieldToEventLoop = () => new Promise<void>((r) => setTimeout(r, 0));
