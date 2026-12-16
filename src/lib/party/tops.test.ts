import { describe, expect, it } from 'vitest';
import { tops } from './tops';
import type { Performance } from './types';

const perf = (participantId: string, extra: Partial<Performance> = {}): Performance => ({
  turnId: `t-${Math.random()}`,
  participantId,
  name: participantId,
  title: 'Canción',
  reactions: 0,
  ratingSum: 0,
  ratingCount: 0,
  skipped: false,
  ...extra,
});

describe('tops', () => {
  it('mostSung counts non-skipped performances per participant, top 3, latest name', () => {
    const h = [perf('A'), perf('B'), perf('A', { name: 'Ana' }), perf('C'), perf('C', { skipped: true }), perf('D'), perf('A', { name: 'Ana' })];
    expect(tops(h, false).mostSung).toEqual([
      { name: 'Ana', count: 3 },
      { name: 'B', count: 1 },
      { name: 'C', count: 1 },
    ]);
  });

  it('mostReacted is the one with most reactions, null if none has any', () => {
    expect(tops([perf('A'), perf('B')], false).mostReacted).toBeNull();
    expect(tops([perf('A', { reactions: 4 }), perf('B', { reactions: 9 })], false).mostReacted?.participantId).toBe('B');
  });

  it('bestRated needs 2+ votes and ratings on', () => {
    const h = [perf('A', { ratingSum: 5, ratingCount: 1 }), perf('B', { ratingSum: 9, ratingCount: 2 }), perf('C', { ratingSum: 8, ratingCount: 2 })];
    expect(tops(h, false).bestRated).toBeNull();
    expect(tops(h, true).bestRated).toMatchObject({ participantId: 'B', avg: 4.5 });
    expect(tops([perf('A', { ratingSum: 5, ratingCount: 1 })], true).bestRated).toBeNull();
  });
});
