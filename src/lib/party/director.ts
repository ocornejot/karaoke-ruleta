import type { PartyAction } from './types';
import type { PartyView } from './view';

export const SPIN_MS = 5000;
/** ~6 s de "¡Bravo!" + 5 s del top de la noche */
export const CELEBRATE_MS = 11000;
export const BRAVO_MS = 6000;

/**
 * Qué acción de tiempo debe mandar la TV ahora.
 * phaseSeenAt = hora LOCAL en que la TV vio por primera vez el par (status, turn.id),
 * así no dependemos del reloj del servidor.
 */
export function directorAction(view: PartyView, phaseSeenAt: number, now: number): PartyAction | null {
  if (view.paused || !view.turn) return null;
  const elapsed = now - phaseSeenAt;
  const turnId = view.turn.id;
  switch (view.status) {
    case 'spinning':
      return elapsed >= SPIN_MS ? { type: 'beginCountdown', turnId } : null;
    case 'countdown':
      return elapsed >= view.countdownSeconds * 1000 ? { type: 'startSong', turnId } : null;
    case 'celebrating':
      return elapsed >= CELEBRATE_MS ? { type: 'next', turnId } : null;
    default:
      return null;
  }
}
