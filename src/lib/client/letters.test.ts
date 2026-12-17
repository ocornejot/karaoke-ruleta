import { describe, expect, it } from 'vitest';
import { countUp, letters } from './letters';

describe('letters (para que el nombre caiga letra por letra)', () => {
  it('respeta acentos y ñ como una sola letra', () => {
    expect(letters('Noé')).toEqual(['N', 'o', 'é']);
    expect(letters('Iñaki')).toHaveLength(5);
    expect(letters('Noé')).toEqual(['N', 'o', 'é']);
  });

  it('un emoji compuesto es una sola pieza', () => {
    expect(letters('Ana 👩‍🎤')).toEqual(['A', 'n', 'a', ' ', '👩‍🎤']);
  });
});

describe('countUp (contador que sube)', () => {
  it('va de 0 al total, sin pasarse, y frena al final', () => {
    expect(countUp(40, 0)).toBe(0);
    expect(countUp(40, 1)).toBe(40);
    expect(countUp(40, 1.5)).toBe(40);
    expect(countUp(40, -1)).toBe(0);
    // a la mitad del tiempo ya va más de la mitad (frena al final)
    expect(countUp(40, 0.5)).toBeGreaterThan(20);
    expect(countUp(40, 0.5)).toBeLessThan(40);
  });
});
