import { describe, expect, it } from 'vitest';
import { hideCaptions, PLAYER_VARS } from './youtube';

describe('subtítulos de YouTube apagados', () => {
  it('los parámetros del reproductor piden no cargar subtítulos', () => {
    expect(PLAYER_VARS.cc_load_policy).toBe(0);
  });

  it('hideCaptions descarga el módulo de subtítulos (los dos nombres que usa YouTube)', () => {
    const calls: string[] = [];
    hideCaptions({ unloadModule: (m: string) => calls.push(m) });
    expect(calls).toEqual(['captions', 'cc']);
  });

  it('si el reproductor no tiene esa función o truena, no pasa nada', () => {
    expect(() => hideCaptions({})).not.toThrow();
    expect(() =>
      hideCaptions({
        unloadModule: () => {
          throw new Error('x');
        },
      }),
    ).not.toThrow();
  });
});
