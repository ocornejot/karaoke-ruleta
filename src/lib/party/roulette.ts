import type { Participant, PartyState } from './types';

export type Pick =
  | { kind: 'pick'; participantId: string; songIndex: number; candidates: string[]; newRound: boolean; lastOfRound: boolean; reminder: string[] }
  | { kind: 'wait'; reminder: string[] };

export function firstValidSongIndex(p: { queue: Participant['queue'] }): number {
  return p.queue.findIndex((s) => !s.invalid);
}

/**
 * Decide quién sigue. Rondas justas: nadie repite hasta que todos hayan pasado.
 * Los pospuestos quedan fuera hasta que un admin los regrese.
 * - withSong: entran quienes tienen canción.
 * - everyone (parejo): entran todos; si sale alguien sin canción, songIndex = -1 (elegirá en ese momento).
 * `lastOfRound`: solo queda UNA persona por cantar en toda la ronda (con o sin canción); ya todos saben
 *   quién sigue, así que no se gira. Si alguien más aún no canta (aunque no tenga canción), sí se gira:
 *   la ruleta es la emoción y no se debe adelantar quién sigue.
 * `candidates` es lo que muestra la rueda: solo quienes faltan por cantar en la ronda (tengan canción o no).
 *   En modo withSong gana alguien con canción (tienen prioridad); en modo parejo puede salir cualquiera.
 */
export function pickNext(state: PartyState, rng: () => number): Pick {
  const mode = state.settings?.rouletteMode ?? 'withSong';
  const reminder = state.participants.filter((p) => firstValidSongIndex(p) < 0).map((p) => p.name);
  const active = state.participants.filter((p) => !p.postponed);
  const entrants = mode === 'everyone' ? active : active.filter((p) => firstValidSongIndex(p) >= 0);

  if (entrants.length === 0) return { kind: 'wait', reminder };

  let eligible = entrants.filter((p) => !state.sungThisRound.includes(p.id));
  let newRound = false;
  if (eligible.length === 0) {
    // La ronda no se acaba mientras falte alguien (no pospuesto) por cantar: el chiste es que todos participen.
    // Se espera a que aparte canción; un admin puede pasar a la siguiente ronda o posponerlo.
    if (active.some((p) => !state.sungThisRound.includes(p.id))) return { kind: 'wait', reminder };
    eligible = entrants;
    newRound = true;
  }

  // Quien cerró la ronda (y su pareja de dueto) no abre la siguiente, para que nadie cante dos veces seguidas.
  // Con solo 2 personas no hay de otra; y si el único con canción es él, mejor que cante a quedarse esperando.
  let rested: string[] = [];
  if (newRound && active.length >= 3) {
    const closers = lastSingers(state);
    const rest = eligible.filter((p) => !closers.includes(p.id));
    if (rest.length > 0 && rest.length < eligible.length) {
      eligible = rest;
      rested = closers;
    }
  }

  const chosen = eligible[Math.min(eligible.length - 1, Math.floor(rng() * eligible.length))];
  // Quienes faltan en la ronda (al empezar ronda nueva, todos menos quien la acaba de cerrar).
  const missing = newRound ? active.filter((p) => !rested.includes(p.id)) : active.filter((p) => !state.sungThisRound.includes(p.id));

  return {
    kind: 'pick',
    participantId: chosen.id,
    songIndex: firstValidSongIndex(chosen),
    candidates: missing.map((p) => p.id),
    newRound,
    lastOfRound: missing.length === 1,
    reminder,
  };
}

function lastSingers(state: PartyState): string[] {
  const last = state.history.at(-1);
  if (!last) return [];
  return last.partnerId ? [last.participantId, last.partnerId] : [last.participantId];
}
