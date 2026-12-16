import type { Participant, PartyState } from './types';

export type Pick =
  | { kind: 'pick'; participantId: string; songIndex: number; candidates: string[]; newRound: boolean; reminder: string[] }
  | { kind: 'wait'; reminder: string[] };

export function firstValidSongIndex(p: { queue: Participant['queue'] }): number {
  return p.queue.findIndex((s) => !s.invalid);
}

/**
 * Decide quién sigue. Rondas justas: nadie repite hasta que todos los que
 * tienen canción hayan cantado. Prioridad a quien no está pospuesto.
 */
export function pickNext(state: PartyState, rng: () => number): Pick {
  const withSong = state.participants.filter((p) => firstValidSongIndex(p) >= 0);
  const reminder = state.participants.filter((p) => firstValidSongIndex(p) < 0).map((p) => p.name);

  if (withSong.length === 0) return { kind: 'wait', reminder };

  let eligible = withSong.filter((p) => !state.sungThisRound.includes(p.id));
  let newRound = false;
  if (eligible.length === 0) {
    eligible = withSong;
    newRound = true;
  }

  const notPostponed = eligible.filter((p) => !p.postponed);
  const pool = notPostponed.length > 0 ? notPostponed : eligible;
  const chosen = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];

  return {
    kind: 'pick',
    participantId: chosen.id,
    songIndex: firstValidSongIndex(chosen),
    candidates: pool.map((p) => p.id),
    newRound,
    reminder,
  };
}
