import { describe, expect, it } from 'vitest';
import { INTRO_SKIP_S, OUTRO_CUT_S, endAt, startAt } from './trim';

describe('trim', () => {
  it('skips 5 s of intro unless restarted from the beginning', () => {
    expect(INTRO_SKIP_S).toBe(5);
    expect(startAt(false)).toBe(5);
    expect(startAt(true)).toBe(0);
  });

  it('ends 10 s early, but never trims videos under 60 s or unknown durations', () => {
    expect(OUTRO_CUT_S).toBe(10);
    expect(endAt(240)).toBe(230);
    expect(endAt(59)).toBeNull();
    expect(endAt(0)).toBeNull();
    expect(endAt(Number.NaN)).toBeNull();
  });
});
