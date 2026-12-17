export interface BeatState {
  /** promedio lento de los bajos */
  avg: number;
  /** golpe actual 0..1: sube de golpe y se apaga suave */
  beat: number;
}

/** Un cuadro de análisis: `bass` (0..1) contra su promedio reciente → qué tan fuerte "late" ahora. */
export function beatStep(s: BeatState, bass: number): BeatState {
  const avg = s.avg * 0.96 + bass * 0.04;
  const punch = Math.min(1, Math.max(0, (bass - s.avg) * 6));
  return { avg, beat: Math.max(punch, s.beat * 0.85) };
}
