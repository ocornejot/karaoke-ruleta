import { BRAVO_MS } from './director';
import type { PartyState } from './types';

const WAITING = new Set(['lobby', 'waiting', 'choosing', 'ended']);

/**
 * ¿Suena la musiquita (y baila la pantalla)? Mientras se espera, en "Así va la noche"
 * (después del ¡Bravo!) y en el cierre. Nunca encima de la ruleta, la cuenta o el karaoke.
 */
export function waitingMusicOn(view: { status: PartyState['status']; settings: { waitingMusic: boolean } }, elapsedMs: number): boolean {
  if (!view.settings.waitingMusic) return false;
  if (view.status === 'celebrating') return elapsedMs >= BRAVO_MS;
  return WAITING.has(view.status);
}

/** Cuánto suena la música según el nivel que puso el admin (por si ya los tiene hartos): ~-5 dB por nivel. */
export function musicGain(level: number | undefined): number {
  if (level === 1) return 0.55;
  if (level === 2) return 0.3;
  return 1;
}
