import { describe, expect, it } from 'vitest';
import { wrappedWindow } from './wrappedWindow';
import { archetype, type ArchetypeInput, reelStats } from './wrapped';

const local = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('wrappedWindow', () => {
  it('is active from 1 December to 7 January', () => {
    expect(wrappedWindow(local(2026, 11, 30)).active).toBe(false);
    expect(wrappedWindow(local(2026, 12, 1))).toEqual({ active: true, year: 2026, forced: false });
    expect(wrappedWindow(local(2026, 12, 31)).year).toBe(2026);
    expect(wrappedWindow(local(2027, 1, 7))).toEqual({ active: true, year: 2026, forced: false });
    expect(wrappedWindow(local(2027, 1, 8)).active).toBe(false);
  });

  it('supports ?wrapped=1 and ?wrapped=<year> overrides', () => {
    expect(wrappedWindow(local(2026, 6, 1), '?wrapped=1')).toEqual({ active: true, year: 2025, forced: true });
    expect(wrappedWindow(local(2026, 6, 1), '?wrapped=2024')).toEqual({ active: true, year: 2024, forced: true });
    expect(wrappedWindow(local(2026, 12, 5), 'wrapped=1').year).toBe(2026);
    expect(wrappedWindow(local(2026, 6, 1), '?wrapped=nope').active).toBe(false);
  });
});

const base: ArchetypeInput = { messagesSent: 0, likes: 0, saves: 0, storiesViewed: 0, storiesPosted: 0, posts: 0, comments: 0, nightShare: 0, activity: 0 };

describe('archetype rules', () => {
  it('Night Owl when ≥20% of a meaningful amount of activity is after midnight', () => {
    expect(archetype({ ...base, activity: 200, nightShare: 0.3, likes: 2000 }).id).toBe('night-owl');
    expect(archetype({ ...base, activity: 20, nightShare: 0.9 }).id).not.toBe('night-owl');
  });
  it('Storyteller with 30+ stories', () => {
    expect(archetype({ ...base, storiesPosted: 45 }).id).toBe('storyteller');
  });
  it('Connector when DM-heavy', () => {
    expect(archetype({ ...base, messagesSent: 900, likes: 300 }).id).toBe('connector');
    expect(archetype({ ...base, messagesSent: 900, likes: 5000 }).id).not.toBe('connector');
  });
  it('Lurker watches a lot and posts little', () => {
    expect(archetype({ ...base, storiesViewed: 800, likes: 200, posts: 1 }).id).toBe('lurker');
  });
  it('Curator likes and saves a lot (but also posts)', () => {
    expect(archetype({ ...base, likes: 1500, saves: 10, posts: 20 }).id).toBe('curator');
  });
  it('falls back to Explorer', () => {
    const a = archetype(base);
    expect(a.id).toBe('explorer');
    expect(a.triggers.length).toBeGreaterThan(0);
  });
});

describe('reelStats', () => {
  const min = 60_000;
  const t0 = Date.UTC(2026, 11, 1, 10);
  // Day 1: three reels 2 min apart, then a 10-min gap (new session) and one more 1 min later.
  // Day 3: one reel. Covered span = 3 days.
  const times = [t0, t0 + 2 * min, t0 + 4 * min, t0 + 14 * min, t0 + 15 * min, t0 + 2 * 86_400_000];
  const r = reelStats(times, 'UTC')!;

  it('counts reels, span, average and record day', () => {
    expect(r.total).toBe(6);
    expect([r.first, r.last, r.days]).toEqual(['2026-12-01', '2026-12-03', 3]);
    expect(r.perDay).toBe(2);
    expect(r.record).toEqual({ day: '2026-12-01', count: 5 });
  });

  it('adds only gaps of 5 minutes or less', () => {
    expect(r.hours * 60).toBeCloseTo(5); // 2 + 2 + 1
    expect(r.hoursPerDay * 60).toBeCloseTo(5 / 3);
  });

  it('projects a year and scroll distance', () => {
    expect(r.km).toBeCloseTo(6 * 15.5 / 100_000);
    expect(r.perYear.hours).toBeCloseTo(r.hoursPerDay * 365);
    expect(r.perYear.days).toBeCloseTo(r.perYear.hours / 24);
    expect(r.perYear.months).toBeCloseTo(r.perYear.hours / 720);
    expect(r.perYear.km).toBeCloseTo((r.km / 3) * 365);
  });

  it('is null without reels', () => {
    expect(reelStats([], 'UTC')).toBeNull();
  });
});
