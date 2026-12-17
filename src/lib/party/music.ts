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
