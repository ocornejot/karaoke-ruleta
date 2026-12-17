import { describe, expect, it } from 'vitest';
import { party, person, song, turn } from './testkit';
import { takenBy } from './taken';
import type { Performance } from './types';

const sung = (participantId: string, videoId?: string, extra: Partial<Performance> = {}): Performance => ({
  turnId: `t-${participantId}`,
  participantId,
  name: participantId,
  title: 'T',
  videoId,
  reactions: 0,
  ratingSum: 0,
  ratingCount: 0,
  skipped: false,
  ...extra,
});

describe('takenBy', () => {
  it('nadie la tiene → null', () => {
    expect(takenBy(party({ participants: [person('Ana', [song('a')])] }), 'zzz')).toBeNull();
  });

  it('alguien la tiene apartada → quién y "queued"', () => {
    const s = party({ participants: [person('Ana'), person('Nena', [song('x'), song('v1')])] });
    expect(takenBy(s, 'v1')).toEqual({ participantId: 'Nena', name: 'Nena', when: 'queued' });
  });

  it('las canciones inválidas no cuentan', () => {
    const s = party({ participants: [person('Nena', [song('v1', { invalid: true })])] });
    expect(takenBy(s, 'v1')).toBeNull();
  });

  it('se está cantando ahorita → "now" (gana sobre apartada)', () => {
    const s = party({ participants: [person('Ana', [song('v1')]), person('Beto')], turn: turn('Beto', song('v1')) });
    expect(takenBy(s, 'v1')).toEqual({ participantId: 'Beto', name: 'Beto', when: 'now' });
  });

  it('ya se cantó hoy → "sung"; las saltadas no cuentan', () => {
    const s = party({ participants: [person('Ana')], history: [sung('Ana', 'v1'), sung('Beto', 'v2', { skipped: true })] });
    expect(takenBy(s, 'v1')).toEqual({ participantId: 'Ana', name: 'Ana', when: 'sung' });
    expect(takenBy(s, 'v2')).toBeNull();
  });

  it('apartada gana sobre ya cantada', () => {
    const s = party({ participants: [person('Nena', [song('v1')])], history: [sung('Ana', 'v1')] });
    expect(takenBy(s, 'v1')?.when).toBe('queued');
  });
});
