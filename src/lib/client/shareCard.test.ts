import { describe, expect, it } from 'vitest';
import { wrapText } from './shareCard';

/** cada letra mide 10 */
const measure = (s: string) => [...s].length * 10;

describe('renglones para la imagen del resumen', () => {
  it('short text stays in one line', () => {
    expect(wrapText(measure, 'Hola', 100, 2)).toEqual(['Hola']);
  });

  it('breaks between words', () => {
    expect(wrapText(measure, 'uno dos tres cuatro', 90, 3)).toEqual(['uno dos', 'tres', 'cuatro']);
  });

  it('cuts the last allowed line with "…"', () => {
    expect(wrapText(measure, 'uno dos tres cuatro cinco', 90, 2)).toEqual(['uno dos', 'tres cua…']);
  });

  it('a single word longer than the line is cut with "…"', () => {
    expect(wrapText(measure, 'Supercalifragilístico', 60, 1)).toEqual(['Super…']);
  });

  it('with one line allowed, what does not fit is cut with "…" (never dropped silently)', () => {
    expect(wrapText(measure, 'Octavio y Martín', 120, 1)).toEqual(['Octavio y M…']);
  });
});
