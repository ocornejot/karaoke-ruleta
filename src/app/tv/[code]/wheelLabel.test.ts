import { describe, expect, it } from 'vitest';
import { LABEL, wheelLabel } from './wheelLabel';

/** Lo que mide el texto a lo largo del radio y lo que mide la rebanada donde termina (fracciones del diámetro). */
function fits(text: string, font: number, n: number) {
  const length = [...text].length * LABEL.charWidth * font;
  const innerRadius = LABEL.start - Math.min(length, LABEL.room);
  const slice = (2 * Math.PI * innerRadius) / n;
  return { alongRadius: length <= LABEL.room + 1e-9, insideSlice: font <= slice * LABEL.fill + 1e-9 };
}

describe('nombres en la ruleta', () => {
  it('few people, short name: full name at the biggest size', () => {
    expect(wheelLabel('Ana', 3)).toEqual({ text: 'Ana', font: LABEL.maxFont, clipped: false });
  });

  it('never overlaps the next slice nor runs into the center', () => {
    const names = ['Ana', 'Beto', 'María Guadalupe Hernández', 'Octavio Cornejo', 'Lupita', 'Esperanza Martínez', 'Juan Carlos', 'Abuelita Chuy'];
    for (const n of [2, 4, 6, 8, 10, 12, 16, 20])
      for (const name of names) {
        const l = wheelLabel(name, n);
        if (l.clipped) continue;
        expect(fits(l.text, l.font, n), `${name} con ${n}`).toEqual({ alongRadius: true, insideSlice: true });
        expect(l.font).toBeGreaterThanOrEqual(LABEL.minFont);
      }
  });

  it('a long name that does not fit is shortened to the first name before going tiny', () => {
    const l = wheelLabel('María Guadalupe Hernández', 12);
    expect(l.text).toBe('María');
    expect(l.clipped).toBe(false);
  });

  it('a single word too long even at the smallest size gets clipped with "…"', () => {
    const l = wheelLabel('Supercalifragilisticoespialidoso', 8);
    expect(l).toMatchObject({ text: 'Supercalifragilisticoespialidoso', font: LABEL.minFont, clipped: true });
  });

  it('emojis and spaces count as letters, not as code units', () => {
    expect(wheelLabel('  Ana 🎤 ', 3).text).toBe('Ana 🎤');
  });

  it('a full name that would be too small to read from the couch uses the first name', () => {
    const l = wheelLabel('Juan Carlos Pérez', 12);
    expect(l.text).toBe('Juan');
    expect(l.font).toBeGreaterThanOrEqual(LABEL.readable);
  });

  it('but keeps the full name if someone else has the same first name', () => {
    expect(wheelLabel('Juan Carlos Pérez', 12, ['Juan Carlos Pérez', 'Juan López', 'Ana']).text).toBe('Juan Carlos Pérez');
    expect(wheelLabel('María Guadalupe Hernández', 12, ['María Guadalupe Hernández', 'María José']).text).not.toBe('María');
  });
});
