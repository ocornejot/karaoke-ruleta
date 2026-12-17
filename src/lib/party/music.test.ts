import { describe, expect, it } from 'vitest';
import { BRAVO_MS } from './director';
import { waitingMusicOn } from './music';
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
