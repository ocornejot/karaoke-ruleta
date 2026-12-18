import { describe, expect, it } from 'vitest';
import { awards } from './awards';
import type { Performance } from './types';

let n = 0;
const perf = (participantId: string, extra: Partial<Performance> = {}): Performance => ({
  turnId: `t${++n}`,
  participantId,
  name: participantId,
  title: `Canción de ${participantId}`,
  reactions: 0,
  ratingSum: 0,
  ratingCount: 0,
  skipped: false,
  ...extra,
});
const byKey = (h: Performance[], ratings = false) => Object.fromEntries(awards(h, ratings).map((a) => [a.key, a]));

describe('premios de la noche', () => {
  it('nobody sang → no awards', () => {
    expect(awards([], true)).toEqual([]);
    expect(awards([perf('A', { skipped: true })], true)).toEqual([]);
  });

  it('ovación: who got the most reactions over all their songs', () => {
    const a = byKey([perf('A', { reactions: 3 }), perf('B', { reactions: 5 }), perf('A', { reactions: 4 })]);
    expect(a.ovation).toMatchObject({ icon: '🔥', name: 'A', detail: '7 reacciones' });
  });

  it('la canción de la noche: the single performance with most reactions', () => {
    const a = byKey([perf('A', { reactions: 3 }), perf('B', { reactions: 5, title: 'Hermoso Cariño' })]);
    expect(a.song).toMatchObject({ name: 'B', detail: '«Hermoso Cariño» · 5 reacciones' });
  });

  it('la voz de la noche: best rated, only with ratings on and 2+ votes', () => {
    const h = [perf('A', { ratingSum: 9, ratingCount: 2 }), perf('B', { ratingSum: 5, ratingCount: 1 })];
    expect(byKey(h, true).voice).toMatchObject({ name: 'A', detail: '★ 4.5 con «Canción de A»' });
    expect(byKey(h, false).voice).toBeUndefined();
  });

  it('el alma de la fiesta: who sent the most reactions to others', () => {
    const a = byKey([perf('A', { fans: [{ participantId: 'C', name: 'Caro', count: 6 }, { participantId: 'B', name: 'B', count: 2 }] })]);
    expect(a.soul).toMatchObject({ icon: '📣', name: 'Caro', detail: 'mandó 6 reacciones' });
  });

  it('pura valentía: who sang the most, only from 2 songs; a tie goes to who sang first', () => {
    expect(byKey([perf('A'), perf('B')]).brave).toBeUndefined();
    const a = byKey([perf('B'), perf('A'), perf('A'), perf('B'), perf('C')]);
    expect(a.brave).toMatchObject({ name: 'B', detail: 'cantó 2 canciones' });
  });

  it('dueto estrella: the duet with the most reactions', () => {
    const a = byKey([
      perf('A', { partnerId: 'B', partnerName: 'Beto', reactions: 2 }),
      perf('C', { partnerId: 'D', partnerName: 'Dani', reactions: 7, title: 'Juntos' }),
      perf('E', { reactions: 20 }),
    ]);
    expect(a.duet).toMatchObject({ icon: '🤝', name: 'C y Dani', detail: '«Juntos» · 7 reacciones' });
    expect(byKey([perf('A', { reactions: 3 })]).duet).toBeUndefined();
  });

  it('detallazo: who dedicated the most songs', () => {
    const a = byKey([perf('A', { dedication: 'Para mi mamá' }), perf('B', { dedication: 'Para ti' }), perf('B', { dedication: 'Otra' })]);
    expect(a.heart).toMatchObject({ icon: '🎁', name: 'B', detail: 'dedicó 2 canciones' });
    expect(byKey([perf('A', { dedication: 'Para mi mamá', title: 'Amor eterno' })]).heart).toMatchObject({ name: 'A', detail: 'dedicó «Amor eterno»' });
  });

  it('only positive awards, in a fixed order, and nothing without reactions', () => {
    const keys = awards([perf('A'), perf('B')], true).map((a) => a.key);
    expect(keys).toEqual([]);
    const all = awards(
      [
        perf('A', { reactions: 3, ratingSum: 10, ratingCount: 2, dedication: 'x', fans: [{ participantId: 'B', name: 'B', count: 3 }] }),
        perf('A', { partnerId: 'B', partnerName: 'B', reactions: 1 }),
      ],
      true,
    ).map((a) => a.key);
    expect(all).toEqual(['ovation', 'voice', 'song', 'soul', 'brave', 'duet', 'heart']);
  });
});
