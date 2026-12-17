/** Casi todos los videos de karaoke traen ~8–10 s de intro y de outro. */
export const INTRO_SKIP_S = 5;
export const OUTRO_CUT_S = 10;
const MIN_TRIM_DURATION_S = 60;

/** Segundo en que arranca el video ("Reiniciar desde el inicio" → 0). */
export function startAt(fromStart: boolean): number {
  return fromStart ? 0 : INTRO_SKIP_S;
}

/** Segundo en que damos la canción por terminada, o null si no se recorta. */
export function endAt(durationS: number): number | null {
  if (!Number.isFinite(durationS) || durationS < MIN_TRIM_DURATION_S) return null;
  return durationS - OUTRO_CUT_S;
}
