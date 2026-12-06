/**
 * Virtual file system over one or more zip archives (and/or loose files from a folder pick).
 * Reads only the central directory up front; entries are extracted lazily on demand,
 * so multi-GB exports never load fully into memory.
 */
import { BlobReader, BlobWriter, TextWriter, ZipReader, configure, type FileEntry } from '@zip.js/zip.js';
import { makeResolver, normalizeExportPath } from './paths';

// We already run inside a dedicated worker; avoid nested workers (and keep the CSP simple).
configure({ useWebWorkers: false });

type Node = { kind: 'zip'; entry: FileEntry; size: number } | { kind: 'file'; file: Blob; size: number };

export interface InputFile {
  name: string;
  /** For folder picks: path relative to the picked folder. */
  relativePath?: string;
  blob: Blob;
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  avif: 'image/avif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
};

export const mimeFor = (path: string) => MIME[path.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

export class ZipVFS {
  private nodes = new Map<string, Node>();
  private readers: ZipReader<Blob>[] = [];
  private resolver: ((uri: string) => string | null) | null = null;
  sources: string[] = [];

  async add(input: InputFile): Promise<number> {
    this.resolver = null;
    if (/\.zip$/i.test(input.name) && !input.relativePath) {
      const reader = new ZipReader(new BlobReader(input.blob));
      this.readers.push(reader);
      const entries = await reader.getEntries();
      let n = 0;
      for (const e of entries) {
        if (e.directory) continue;
        const path = normalizeExportPath(e.filename);
        if (!path || path.startsWith('__MACOSX/')) continue;
        this.nodes.set(path, { kind: 'zip', entry: e, size: e.uncompressedSize });
        n++;
      }
      this.sources.push(input.name);
      return n;
    }
    const path = normalizeExportPath(input.relativePath ?? input.name);
    this.nodes.set(path, { kind: 'file', file: input.blob, size: input.blob.size });
    return 1;
  }

  get paths(): string[] {
    return [...this.nodes.keys()];
  }

  has(path: string) {
    return this.nodes.has(path);
  }

  resolve(uri: string): string | null {
    if (this.nodes.has(uri)) return uri;
    this.resolver ??= makeResolver(this.nodes.keys());
    return this.resolver(uri);
  }

  async readText(path: string): Promise<string> {
    const n = this.nodes.get(path);
    if (!n) throw new Error(`Not found: ${path}`);
    if (n.kind === 'file') return n.file.text();
    return n.entry.getData(new TextWriter('utf-8'));
  }

  async readBlob(uri: string): Promise<Blob | null> {
    const path = this.resolve(uri);
    if (!path) return null;
    const n = this.nodes.get(path)!;
    if (n.kind === 'file') return n.file.slice(0, n.file.size, mimeFor(path));
    return n.entry.getData(new BlobWriter(mimeFor(path)));
  }

  async close() {
    await Promise.allSettled(this.readers.map((r) => r.close()));
    this.readers = [];
    this.nodes.clear();
  }
}
