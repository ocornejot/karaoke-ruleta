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
const meta = (v: string, partnerId?: string) => ({ videoId: v, title: `T ${v}`, channel: 'C', thumbnail: '', ...(partnerId ? { partnerId } : {}) });
const duet = (v: string) => song(v, { partnerId: 'Beto', partnerName: 'Beto' });

describe('duetos', () => {
  it('adding a song with a partner stores who they invited (no acceptance needed)', () => {
    const s = ok(run(party({ participants: [person('Ana'), person('Beto')] }), { type: 'addSong', participantId: 'Ana', song: meta('v1', 'Beto') }, dev('Ana')));
    expect(s.participants[0].queue[0]).toMatchObject({ videoId: 'v1', partnerId: 'Beto', partnerName: 'Beto' });
    expect(s.participants[1].queue).toEqual([]);
  });

  it('cannot invite yourself or someone who is not in the party', () => {
    const s = party({ participants: [person('Ana'), person('Beto')] });
    expect(run(s, { type: 'addSong', participantId: 'Ana', song: meta('v1', 'Ana') }, dev('Ana'))).toEqual({ ok: false, error: 'invalid' });
    expect(run(s, { type: 'addSong', participantId: 'Ana', song: meta('v1', 'Zoe') }, dev('Ana'))).toEqual({ ok: false, error: 'invalid' });
  });

  it('when the duet ends, both count as having sung this round (the partner skips their turn)', () => {
    const s = party({ status: 'singing', participants: [person('Ana'), person('Beto', [song('b')]), person('Caro', [song('c')])], turn: turn('Ana', duet('d'), { id: 't1' }) });
    const after = ok(run(s, { type: 'songEnded', turnId: 't1' }));
    expect(after.sungThisRound).toEqual(['Ana', 'Beto']);
    const next = ok(run(after, { type: 'next', turnId: 't1' }));
    expect(next.turn?.participantId).toBe('Caro');
  });

  it('the performance is recorded with the partner', () => {
    const s = party({ status: 'celebrating', participants: [person('Ana'), person('Beto')], turn: turn('Ana', duet('d'), { id: 't1', reactions: 5 }) });
    expect(ok(run(s, { type: 'next', turnId: 't1' })).history[0]).toMatchObject({ participantId: 'Ana', partnerId: 'Beto', partnerName: 'Beto', reactions: 5 });
  });

  it('skipping before singing does not use up the partner turn; cutting it short while singing does', () => {
    const before = party({ status: 'countdown', participants: [person('Ana'), person('Beto')], turn: turn('Ana', duet('d'), { id: 't1' }) });
    expect(ok(run(before, { type: 'skip', turnId: 't1' })).sungThisRound).toEqual(['Ana']);
    const singing = party({ status: 'singing', participants: [person('Ana'), person('Beto')], turn: turn('Ana', duet('d'), { id: 't1' }) });
    expect(ok(run(singing, { type: 'skip', turnId: 't1' })).sungThisRound).toEqual(['Ana', 'Beto']);
  });

  it('removing the partner turns their duets into solos', () => {
    const s = party({ participants: [person('Ana', [duet('d')]), person('Beto')] });
    const after = ok(run(s, { type: 'removeParticipant', participantId: 'Beto' }));
    expect(after.participants[0].queue[0].partnerId).toBeUndefined();
    expect(after.participants[0].queue[0].partnerName).toBeUndefined();
  });

  it('the partner, like the singer, cannot rate their own duet', () => {
    const s = party({
      status: 'singing',
      settings: { ratingsEnabled: true, announcerVoice: true, rouletteMode: 'withSong', waitingMusic: true, musicLevel: 0 },
      participants: [person('Ana'), person('Beto'), person('Caro')],
      turn: turn('Ana', duet('d'), { id: 't1' }),
    });
    expect(run(s, { type: 'rate', turnId: 't1', stars: 5 }, dev('Beto'))).toEqual({ ok: false, error: 'forbidden' });
    expect(run(s, { type: 'rate', turnId: 't1', stars: 5 }, dev('Caro')).ok).toBe(true);
  });
});
