// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { makeDemoExport } from '../demo/makeFixture';
import { ZipVFS } from '../zip/vfs';
import { buildExport } from './buildExport';
import { followSets } from '../insights/connections';
import { normalizeExportPath } from '../zip/paths';

async function load() {
  const vfs = new ZipVFS();
  await vfs.add({ name: 'demo.zip', blob: new Blob([makeDemoExport({ now: Date.UTC(2026, 11, 6), seed: 7 }) as BlobPart]) });
  const data = await buildExport({ paths: vfs.paths, readText: (p) => vfs.readText(p), sources: vfs.sources });
  return { vfs, data };
}

describe('buildExport on the synthetic fixture', () => {
  it('parses connections across multi-part files with case/URL variants', async () => {
    const { data } = await load();
    expect(data.connections.followers).toHaveLength(200);
    expect(data.connections.following).toHaveLength(215);
    const s = followSets(data.connections.followers, data.connections.following);
    expect(s.mutuals).toHaveLength(180);
    expect(s.fans).toHaveLength(20);
    expect(s.notFollowingBack).toHaveLength(35);
  });

  it('merges multi-part threads, repairs text and detects me', async () => {
    const { data } = await load();
    expect(data.messages.me).toBe('Demo User');
    const big = data.messages.threads.find((t) => t.messages.length === 420);
    expect(big).toBeTruthy();
    const ts = big!.messages.map((m) => m.ts);
    expect([...ts].sort((a, b) => a - b)).toEqual(ts);
    expect(data.profile?.bio).toContain('ഡെമോ');
    expect(data.messages.threads.some((t) => t.isGroup)).toBe(true);
    expect(data.messages.requests).toHaveLength(1);
  });

  it('builds capabilities and an import report without errors', async () => {
    const { data, vfs } = await load();
    expect(data.capabilities.likes && data.capabilities.messages && data.capabilities.posts).toBe(true);
    expect(data.capabilities.blocked).toBe(false);
    expect(data.report.files.filter((f) => f.status === 'error')).toEqual([]);
    expect(data.content.stories.every((s) => vfs.resolve(s.uri))).toBe(true);
    expect(data.content.posts.every((p) => p.lat != null)).toBe(true);
  });

  it('never crashes on malformed files', async () => {
    const vfs = new ZipVFS();
    await vfs.add({ name: 'followers_1.json', relativePath: 'x/connections/followers_and_following/followers_1.json', blob: new Blob(['{not json']) });
    await vfs.add({ name: 'liked_posts.json', relativePath: 'x/your_instagram_activity/likes/liked_posts.json', blob: new Blob(['{"unexpected": true}']) });
    const data = await buildExport({ paths: vfs.paths, readText: (p) => vfs.readText(p), sources: [] });
    expect(data.report.files.find((f) => f.path.endsWith('followers_1.json'))?.status).toBe('error');
    expect(data.likes.posts).toEqual([]);
  });
});

describe('normalizeExportPath', () => {
  it('strips a wrapping root folder', () => {
    expect(normalizeExportPath('instagram-user-2026/connections/followers_and_following/followers_1.json')).toBe('connections/followers_and_following/followers_1.json');
    expect(normalizeExportPath('media/stories/202611/x.mp4')).toBe('media/stories/202611/x.mp4');
    expect(normalizeExportPath('a\\b\\messages\\inbox\\t\\message_1.json')).toBe('messages/inbox/t/message_1.json');
  });
});
