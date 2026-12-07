import { describe, expect, it } from 'vitest';
import { followSets, followTimeline } from './connections';

const u = (username: string, ts = 1_700_000_000_000) => ({ username, ts });

describe('followSets', () => {
  it('computes mutuals, fans and not-following-back with case and URL variants', () => {
    const followers = [u('Alice'), u('bob'), u('https://www.instagram.com/carol'), u('@dave')];
    const following = [u('alice'), u('https://www.instagram.com/_u/Carol'), u('erin'), u('frank')];
    const s = followSets(followers, following);
    expect(s.mutuals.map((x) => x.username).sort()).toEqual(['alice', 'carol']);
    expect(s.fans.map((x) => x.username).sort()).toEqual(['bob', 'dave']);
    expect(s.notFollowingBack.map((x) => x.username).sort()).toEqual(['erin', 'frank']);
  });

  it('keeps both dates on mutuals', () => {
    const s = followSets([u('x', 1000)], [u('x', 2000)]);
    expect(s.mutuals[0]).toMatchObject({ followedYouTs: 1000, youFollowedTs: 2000 });
  });

  it('handles empty lists', () => {
    expect(followSets([], [])).toEqual({ mutuals: [], fans: [], notFollowingBack: [] });
  });
});

describe('followTimeline', () => {
  it('builds cumulative monthly counts with gap months filled', () => {
    const jan = Date.UTC(2025, 0, 15);
    const mar = Date.UTC(2025, 2, 15);
    const t = followTimeline([u('a', jan), u('b', mar), u('c', mar)], [], 'UTC');
    expect(t.map((p) => p.month)).toEqual(['2025-01', '2025-02', '2025-03']);
    expect(t.map((p) => p.cumulativeFollowers)).toEqual([1, 1, 3]);
  });
});
