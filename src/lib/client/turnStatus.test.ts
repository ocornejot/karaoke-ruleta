import { describe, expect, it } from 'vitest';
import { turnStatus } from './turnStatus';
import { toView } from '../party/view';
import { party, person, song, turn } from '../party/testkit';
import type { PartyState, Status } from '../party/types';

const withTurn = (status: Status, extra: Partial<PartyState> = {}) =>
  toView(
    party({
      status,
      participants: [person('A'), person('B', [song('b')]), person('C', [song('c')]), person('D', [song('x', { invalid: true })])],
      turn: turn('A', song('a'), { candidates: ['A', 'B'] }),
      ...extra,
    }),
    null,
  );

describe('turnStatus', () => {
  it.each<[Status, string]>([
    ['countdown', 'singing'],
    ['singing', 'singing'],
  ])('con el turno en %s → %s', (status, kind) => {
    expect(turnStatus(withTurn(status), 'A')).toEqual({ kind });
  });

  it('mientras gira la ruleta, el cel del que va a salir NO lo adelanta: dice lo mismo que a los demás', () => {
    expect(turnStatus(withTurn('spinning'), 'A')).toEqual({ kind: 'spinning' });
    expect(turnStatus(withTurn('spinning'), 'B')).toEqual({ kind: 'spinning' });
  });

  it('si es el último de la ronda (no se gira), sí le avisa que sigue', () => {
    const v = toView(party({ status: 'spinning', participants: [person('A')], turn: turn('A', song('a'), { lastOfRound: true }) }), null);
    expect(turnStatus(v, 'A')).toEqual({ kind: 'up_next' });
  });

  it('ya cantó esta ronda', () => {
    expect(turnStatus(withTurn('singing', { sungThisRound: ['B'] }), 'B')).toEqual({ kind: 'sung_this_round' });
  });

  it('sin canciones válidas', () => {
    expect(turnStatus(withTurn('singing'), 'D')).toEqual({ kind: 'no_songs' });
  });

  it('esperando: cuenta a los otros elegibles', () => {
    expect(turnStatus(withTurn('singing'), 'B')).toEqual({ kind: 'waiting', eligibleCount: 1 });
  });
});
