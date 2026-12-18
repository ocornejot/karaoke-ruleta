import { letters } from '@/lib/client/letters';

/**
 * Medidas de la ruleta, en fracciones del diámetro. El nombre va a lo largo del radio, de la orilla
 * (start) hacia el centro, sin pasar del botón del centro (room); su grosor es el tamaño de letra.
 */
export const LABEL = {
  /** dónde empieza el nombre, medido desde el centro */
  start: 0.44,
  /** cuánto puede medir a lo largo del radio antes de llegar al centro */
  room: 0.31,
  /** ancho promedio de una letra respecto a su tamaño */
  charWidth: 0.62,
  /** qué tanto del ancho de la rebanada puede ocupar */
  fill: 0.85,
  maxFont: 0.055,
  minFont: 0.024,
  /** de aquí para abajo ya cuesta leerlo desde el sillón: mejor solo el primer nombre */
  readable: 0.034,
};

const STEP = 0.0005;

/** El tamaño de letra más grande con el que `text` cabe en su rebanada, o null si ni con el más chico. */
function biggestFont(text: string, n: number): number | null {
  const chars = letters(text).length;
  for (let f = LABEL.maxFont; f >= LABEL.minFont - 1e-9; f -= STEP) {
    const length = chars * LABEL.charWidth * f;
    if (length > LABEL.room) continue;
    // Lo más angosto es donde termina el nombre (más cerca del centro).
    const slice = (2 * Math.PI * (LABEL.start - length)) / n;
    if (f <= slice * LABEL.fill) return Math.round(f / STEP) * STEP;
  }
  return null;
}

/**
 * Cómo escribir un nombre en una ruleta de `n` rebanadas sin que se encime con el de al lado,
 * y que se lea desde lejos:
 * - completo y lo más grande posible;
 * - si así queda muy chiquito (o ni cabe), solo el primer nombre…
 * - …salvo que alguien más (`everyone`) se llame igual: entonces completo, o "María G.";
 * - si nada cabe, cortado con "…".
 * `font` es una fracción del diámetro de la ruleta.
 */
export function wheelLabel(name: string, n: number, everyone: string[] = []): { text: string; font: number; clipped: boolean } {
  const full = name.trim();
  const words = full.split(/\s+/);
  const first = words[0];
  const fullFont = biggestFont(full, n);
  if (fullFont !== null && fullFont >= LABEL.readable) return { text: full, font: fullFont, clipped: false };

  const firstOf = (x: string) => x.trim().split(/\s+/)[0].toLocaleLowerCase('es');
  const shared = everyone.filter((x) => firstOf(x) === first.toLocaleLowerCase('es')).length > 1;
  if (words.length > 1) {
    const short = shared ? `${first} ${letters(words[1])[0]}.` : first;
    if (shared && fullFont !== null) return { text: full, font: fullFont, clipped: false };
    const f = biggestFont(short, n);
    if (f !== null) return { text: short, font: f, clipped: false };
  }
  if (fullFont !== null) return { text: full, font: fullFont, clipped: false };
  return { text: shared ? full : first, font: LABEL.minFont, clipped: true };
}
