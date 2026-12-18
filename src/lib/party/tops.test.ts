import { describe, expect, it } from 'vitest';
import { historyWithCurrent, tops } from './tops';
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
  it('sungCount lists everyone who sang and how many times, in order of first song (not a ranking), latest name', () => {
    const h = [perf('B'), perf('A'), perf('A', { name: 'Ana' }), perf('C', { skipped: true }), perf('D'), perf('A', { name: 'Ana' })];
    expect(tops(h, false).sungCount).toEqual([
      { name: 'B', count: 1 },
      { name: 'Ana', count: 3 },
      { name: 'D', count: 1 },
    ]);
  });

  it('topSongs: top 3 performances by reactions, only those with reactions', () => {
    const h = [perf('A', { reactions: 4 }), perf('B', { reactions: 9 }), perf('C'), perf('D', { reactions: 2 }), perf('E', { reactions: 7 })];
    expect(tops(h, false).topSongs.map((p) => p.participantId)).toEqual(['B', 'E', 'A']);
    expect(tops([perf('A'), perf('B')], false).topSongs).toEqual([]);
  });

  it('topPeople: top 3 by reactions summed over all their songs, only those with reactions', () => {
    const h = [
      perf('A', { reactions: 5 }),
      perf('B', { reactions: 9 }),
      perf('A', { name: 'Ana', reactions: 6 }),
      perf('C', { reactions: 1 }),
      perf('D'),
      perf('E', { reactions: 3, skipped: true }),
    ];
    expect(tops(h, false).topPeople).toEqual([
      { name: 'Ana', reactions: 11 },
      { name: 'B', reactions: 9 },
      { name: 'C', reactions: 1 },
    ]);
  });

  it('bestRated needs 2+ votes and ratings on', () => {
    const h = [perf('A', { ratingSum: 5, ratingCount: 1 }), perf('B', { ratingSum: 9, ratingCount: 2 }), perf('C', { ratingSum: 8, ratingCount: 2 })];
    expect(tops(h, false).bestRated).toBeNull();
    expect(tops(h, true).bestRated).toMatchObject({ participantId: 'B', avg: 4.5 });
    expect(tops([perf('A', { ratingSum: 5, ratingCount: 1 })], true).bestRated).toBeNull();
  });

  it('a duet counts for both singers: sung list and reactions', () => {
    const h = [perf('A', { reactions: 4, partnerId: 'B', partnerName: 'Beto' }), perf('C', { reactions: 1 })];
    const t = tops(h, false);
    expect(t.sungCount).toEqual([
      { name: 'A', count: 1 },
      { name: 'Beto', count: 1 },
      { name: 'C', count: 1 },
    ]);
    expect(t.topPeople).toEqual([
      { name: 'A', reactions: 4 },
      { name: 'Beto', reactions: 4 },
      { name: 'C', reactions: 1 },
    ]);
  });
});

describe('topFans', () => {
  it('top 3 people who reacted the most over the whole night, summed by person, latest name', () => {
    const h = [
      perf('A', { fans: [{ participantId: 'B', name: 'B', count: 4 }, { participantId: 'C', name: 'C', count: 2 }] }),
      perf('B', { fans: [{ participantId: 'C', name: 'Caro', count: 5 }, { participantId: 'D', name: 'D', count: 1 }] }),
      perf('C', { fans: [{ participantId: 'E', name: 'E', count: 3 }] }),
      perf('D'),
    ];
    expect(tops(h, false).topFans).toEqual([
      { name: 'Caro', reactions: 7 },
      { name: 'B', reactions: 4 },
      { name: 'E', reactions: 3 },
    ]);
  });

  it('skipped songs count too: the cheering happened', () => {
    const h = [perf('A', { skipped: true, fans: [{ participantId: 'B', name: 'B', count: 2 }] })];
    expect(tops(h, false).topFans).toEqual([{ name: 'B', reactions: 2 }]);
  });

  it('no fans → empty', () => {
    expect(tops([perf('A')], false).topFans).toEqual([]);
  });
});

describe('historyWithCurrent', () => {
  const turn = { id: 't9', participantId: 'A', singerName: 'Ana', song: { title: 'Bikina', partnerId: 'B', partnerName: 'Beto' }, reactions: 7, ratingAvg: 4.5, ratingCount: 2 };
  it('while celebrating, the song just sung already counts in the top', () => {
    const h = historyWithCurrent({ status: 'celebrating', history: [perf('C')], turn });
    expect(h).toHaveLength(2);
    expect(h[1]).toMatchObject({ turnId: 't9', participantId: 'A', name: 'Ana', title: 'Bikina', partnerId: 'B', partnerName: 'Beto', reactions: 7, ratingSum: 9, ratingCount: 2, skipped: false });
  });
  it('in any other moment it is just the history', () => {
    const history = [perf('C')];
    expect(historyWithCurrent({ status: 'singing', history, turn })).toBe(history);
    expect(historyWithCurrent({ status: 'celebrating', history, turn: null })).toBe(history);
  });
});
