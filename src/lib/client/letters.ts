/** Separa un texto en letras "de verdad" (acentos y emojis compuestos no se parten). */
export function letters(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

/** Contador que sube de 0 a `total` en t ∈ [0,1], frenando al final (ease-out). */
export function countUp(total: number, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return Math.round(total * (1 - Math.pow(1 - x, 3)));
}
