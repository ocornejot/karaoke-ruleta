import { describe, expect, it } from 'vitest';
import { CELEBRATE_MS, SPIN_MS, directorAction } from './director';
import { party, song, turn } from './testkit';
import type { PartyState, Status } from './types';
import { toView } from './view';

const v = (status: Status, extra: Partial<PartyState> = {}) =>
  toView(party({ status, countdownSeconds: 10, turn: turn('A', song('a'), { id: 't1' }), ...extra }), null);

describe('directorAction', () => {
  it('constantes', () => {
    expect(SPIN_MS).toBe(5000);
    expect(CELEBRATE_MS).toBe(11000);
  });

  it('ruleta: espera 5 s y empieza la cuenta', () => {
    expect(directorAction(v('spinning'), 0, 4999)).toBeNull();
    expect(directorAction(v('spinning'), 0, 5000)).toEqual({ type: 'beginCountdown', turnId: 't1' });
  });

  it('cuenta regresiva usa countdownSeconds', () => {
    expect(directorAction(v('countdown'), 100, 10099)).toBeNull();
    expect(directorAction(v('countdown'), 100, 10100)).toEqual({ type: 'startSong', turnId: 't1' });
  });

  it('celebración: 11 s (bravo + top) y siguiente', () => {
    expect(directorAction(v('celebrating'), 0, 10999)).toBeNull();
    expect(directorAction(v('celebrating'), 0, 11000)).toEqual({ type: 'next', turnId: 't1' });
  });

  it.each<Status>(['singing', 'lobby', 'waiting'])('%s → nada', (status) => {
    expect(directorAction(v(status), 0, 999999)).toBeNull();
  });

  it('en pausa nunca avanza', () => {
    expect(directorAction(v('spinning', { paused: true }), 0, 999999)).toBeNull();
    expect(directorAction(v('celebrating', { paused: true }), 0, 999999)).toBeNull();
  });
});
