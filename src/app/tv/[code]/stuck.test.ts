import { describe, expect, it } from 'vitest';
import { STUCK_MS, videoStuck } from './stuck';

describe('videoStuck: el video cargó pero no arrancó solo', () => {
  const base = { ready: true, started: false, paused: false, fading: false };
  it('después de unos segundos sin arrancar, está atorado', () => {
    expect(videoStuck({ ...base, msSinceReady: STUCK_MS + 1 })).toBe(true);
  });
  it('todavía no: le damos tiempo de cargar', () => {
    expect(videoStuck({ ...base, msSinceReady: STUCK_MS - 1 })).toBe(false);
  });
  it('si ya arrancó, o está en pausa a propósito, o se está despidiendo, no está atorado', () => {
    expect(videoStuck({ ...base, started: true, msSinceReady: 60_000 })).toBe(false);
    expect(videoStuck({ ...base, paused: true, msSinceReady: 60_000 })).toBe(false);
    expect(videoStuck({ ...base, fading: true, msSinceReady: 60_000 })).toBe(false);
  });
  it('si ni siquiera está listo el reproductor, no cuenta', () => {
    expect(videoStuck({ ...base, ready: false, msSinceReady: 60_000 })).toBe(false);
  });
});
