import { describe, expect, it } from 'vitest';
import { toView } from './view';
import { party, person, song } from './testkit';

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
