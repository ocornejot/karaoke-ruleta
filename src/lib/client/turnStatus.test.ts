import { describe, expect, it } from 'vitest';
import { turnStatus } from './turnStatus';
import { toView } from '../party/view';
import { party, person, song } from '../party/testkit';
import type { PartyState, Status } from '../party/types';

const withTurn = (status: Status, extra: Partial<PartyState> = {}) =>
  toView(
    party({
      status,
      participants: [person('A'), person('B', [song('b')]), person('C', [song('c')]), person('D', [song('x', { invalid: true })])],
      turn: { id: 't', participantId: 'A', song: song('a'), candidates: ['A', 'B'] },
      ...extra,
    }),
    null,
  );

describe('turnStatus', () => {
  it.each<[Status, string]>([
    ['countdown', 'singing'],
    ['singing', 'singing'],
    ['spinning', 'up_next'],
  ])('con el turno en %s → %s', (status, kind) => {
    expect(turnStatus(withTurn(status), 'A')).toEqual({ kind });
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
