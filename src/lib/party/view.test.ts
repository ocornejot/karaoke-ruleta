import { describe, expect, it } from 'vitest';
import { toView } from './view';
import { party, person, song, turn } from './testkit';
import type { PartyState, Turn } from './types';

describe('toView', () => {
  const s = party({
    participants: [
      person('Yo', [song('a')], { deviceId: 'secreto-123', isAdmin: true }),
      person('Abuelita', [], { deviceId: 'secreto-123' }),
      person('Otro', [], { deviceId: 'otro-456' }),
    ],
  });

  it('nunca expone deviceId', () => {
    const json = JSON.stringify(toView(s, 'secreto-123'));
    expect(json).not.toContain('secreto-123');
    expect(json).not.toContain('otro-456');
    expect(json).not.toContain('deviceId');
  });

  it('marca mis participantes y si soy admin', () => {
    expect(toView(s, 'secreto-123')).toMatchObject({ mine: ['Yo', 'Abuelita'], amAdmin: true });
    expect(toView(s, 'otro-456')).toMatchObject({ mine: ['Otro'], amAdmin: false });
  });

  it('sin device no tiene participantes', () => {
    expect(toView(s, null)).toMatchObject({ mine: [], amAdmin: false });
  });
});

describe('toView: calificaciones', () => {
  const s = party({
    status: 'singing',
    participants: [person('Ana'), person('Beto')],
    turn: turn('Ana', song('a'), { ratings: { 'dev-Beto': 5, 'dev-Caro': 4 } }),
  });

  it('never exposes who voted, only the average, the count and my vote', () => {
    const v = toView(s, 'dev-Beto');
    expect(v.turn).not.toHaveProperty('ratings');
    expect(JSON.stringify(v)).not.toContain('dev-Caro');
    expect(v.turn).toMatchObject({ ratingAvg: 4.5, ratingCount: 2, myRating: 5 });
    expect(toView(s, null).turn).toMatchObject({ myRating: null });
  });

  it('no votes → null average', () => {
    expect(toView(party({ turn: turn('Ana', song('a')) }), null).turn).toMatchObject({ ratingAvg: null, ratingCount: 0 });
  });

  it('does not crash on an old state', () => {
    const old = party({ turn: { id: 't', participantId: 'Ana', song: song('a'), candidates: [] } as unknown as Turn }) as Partial<PartyState>;
    delete old.settings;
    delete old.history;
    expect(toView(old as PartyState, null).turn).toMatchObject({ ratingAvg: null, ratingCount: 0, reactions: 0 });
  });
});
