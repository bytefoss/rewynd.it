import { describe, expect, it } from 'vitest';
import { REVEAL_RISE, REVEAL_SECONDS, revealAt } from './frames';

describe('revealAt', () => {
  it('hides a block until its delay, then fades it in while it rises into place', () => {
    expect(revealAt(0.2, 0.5)).toEqual({ alpha: 0, rise: REVEAL_RISE * 2 });
    const mid = revealAt(0.5 + REVEAL_SECONDS / 2, 0.5);
    expect(mid.alpha).toBeGreaterThan(0.5);
    expect(mid.rise).toBeGreaterThan(0);
    expect(revealAt(0.5 + REVEAL_SECONDS, 0.5)).toEqual({ alpha: 1, rise: 0 });
    expect(revealAt(10, 0.5)).toEqual({ alpha: 1, rise: 0 });
  });
});
