import { describe, expect, it } from 'vitest';
import { applyAction } from './reducer';
import { ctx, party, person, song, turn } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const host: Actor = { kind: 'host' };
const dev = (name: string): Actor => ({ kind: 'device', deviceId: `dev-${name}` });
const run = (s: PartyState, a: PartyAction, actor: Actor = host): Result => applyAction(s, a, actor, ctx());
function ok(r: Result): PartyState {
  if (!r.ok) throw new Error(`esperaba ok, fue ${r.error}`);
  return r.state;
}

describe('terminar la fiesta', () => {
  const people = () => [person('Ana', [song('a')], { isAdmin: true }), person('Beto', [song('b')])];

  it('the host or an admin ends the party; a regular participant cannot', () => {
    const s = party({ status: 'waiting', participants: people() });
    expect(ok(run(s, { type: 'endParty' })).status).toBe('ended');
    expect(ok(run(s, { type: 'endParty' }, dev('Ana'))).status).toBe('ended');
    expect(run(s, { type: 'endParty' }, dev('Beto'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('a song being sung or celebrated still counts in the night summary', () => {
    const singing = party({ status: 'singing', participants: people(), turn: turn('Beto', song('x'), { id: 't1', reactions: 4 }) });
    const s = ok(run(singing, { type: 'endParty' }));
    expect(s.turn).toBeNull();
    expect(s.history).toMatchObject([{ turnId: 't1', participantId: 'Beto', reactions: 4, skipped: false }]);
    const celebrating = party({ status: 'celebrating', participants: people(), turn: turn('Beto', song('x'), { id: 't2' }) });
    expect(ok(run(celebrating, { type: 'endParty' })).history).toHaveLength(1);
  });

  it('a turn that had not started singing is not recorded', () => {
    const spinning = party({ status: 'spinning', participants: people(), turn: turn('Beto', song('x')) });
    expect(ok(run(spinning, { type: 'endParty' })).history).toEqual([]);
  });

  it('once ended, every action is rejected', () => {
    const s = ok(run(party({ status: 'waiting', participants: people() }), { type: 'endParty' }));
    expect(run(s, { type: 'join', name: 'Caro' }, dev('Caro'))).toEqual({ ok: false, error: 'ended' });
    expect(run(s, { type: 'start' })).toEqual({ ok: false, error: 'ended' });
    expect(run(s, { type: 'endParty' })).toEqual({ ok: false, error: 'ended' });
  });
});
