import { describe, expect, it } from 'vitest';
import { BRAVO_MS } from './director';
import { musicGain, waitingMusicOn } from './music';
import type { Status } from './types';

const v = (status: Status, waitingMusic = true) => ({ status, settings: { waitingMusic } });

describe('waitingMusicOn', () => {
  it('plays while people wait: lobby, waiting for songs, someone choosing', () => {
    for (const s of ['lobby', 'waiting', 'choosing'] as const) expect(waitingMusicOn(v(s), 0)).toBe(true);
  });

  it('plays on "así va la noche" (after the bravo), not during the bravo applause', () => {
    expect(waitingMusicOn(v('celebrating'), BRAVO_MS - 1)).toBe(false);
    expect(waitingMusicOn(v('celebrating'), BRAVO_MS)).toBe(true);
  });

  it('plays on the closing screen', () => {
    expect(waitingMusicOn(v('ended'), 0)).toBe(true);
  });

  it('never while someone sings, the roulette spins or the countdown runs', () => {
    for (const s of ['singing', 'spinning', 'countdown'] as const) expect(waitingMusicOn(v(s), 99999)).toBe(false);
  });

  it('respects the setting', () => {
    expect(waitingMusicOn(v('lobby', false), 0)).toBe(false);
  });
});

describe('volumen de la música de fondo', () => {
  it('normal = 1; cada nivel abajo la baja notoriamente; dos niveles queda muy bajita pero se oye', () => {
    expect(musicGain(0)).toBe(1);
    expect(musicGain(1)).toBeLessThan(0.65);
    expect(musicGain(2)).toBeLessThan(musicGain(1) * 0.65);
    expect(musicGain(2)).toBeGreaterThan(0.1);
  });

  it('valores raros o viejos → normal', () => {
    expect(musicGain(undefined)).toBe(1);
    expect(musicGain(7 as never)).toBe(1);
  });
});
