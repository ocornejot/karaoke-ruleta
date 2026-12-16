import { describe, expect, it } from 'vitest';
import { applyAction, upgrade } from './reducer';
import { ctx, party, person, song } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const host: Actor = { kind: 'host' };
const dev = (name: string): Actor => ({ kind: 'device', deviceId: `dev-${name}` });

function ok(r: Result): PartyState {
  if (!r.ok) throw new Error(`esperaba ok, fue ${r.error}`);
  return r.state;
}
const run = (s: PartyState, a: PartyAction, actor: Actor = host) => applyAction(s, a, actor, ctx());

describe('tanda 2: modelo', () => {
  it('upgrade fills defaults for an old state', () => {
    const old = party() as Partial<PartyState>;
    delete old.settings;
    delete old.history;
    delete old.lastFailure;
    const s = upgrade(old as PartyState);
    expect(s.settings).toEqual({ ratingsEnabled: false, announcerVoice: true });
    expect(s.history).toEqual([]);
    expect(s.lastFailure).toBeNull();
  });

  it('applyAction works on an old state without the new fields', () => {
    const old = party({ participants: [person('Ana', [song('v1')])] }) as Partial<PartyState>;
    delete old.settings;
    delete old.history;
    delete old.lastFailure;
    const s = ok(run(old as PartyState, { type: 'start' }));
    expect(s.status).toBe('spinning');
    expect(s.history).toEqual([]);
  });

  it('setSetting by admin toggles; by plain device is forbidden', () => {
    const s = party({ participants: [person('Ana', [], { isAdmin: true }), person('Beto')] });
    const r = ok(run(s, { type: 'setSetting', key: 'ratingsEnabled', value: true }, dev('Ana')));
    expect(r.settings.ratingsEnabled).toBe(true);
    expect(run(s, { type: 'setSetting', key: 'announcerVoice', value: false }, dev('Beto'))).toEqual({ ok: false, error: 'forbidden' });
    expect(ok(run(s, { type: 'setSetting', key: 'announcerVoice', value: false })).settings.announcerVoice).toBe(false);
  });

  it('addSong keeps a trimmed dedication and rejects one over 60 chars', () => {
    const s = party({ participants: [person('Ana')] });
    const add = (dedication: string) =>
      run(s, { type: 'addSong', participantId: 'Ana', song: { videoId: 'v1', title: 't', channel: 'c', thumbnail: '', dedication } }, dev('Ana'));
    expect(ok(add('  Para mi mamá ❤️ ')).participants[0].queue[0].dedication).toBe('Para mi mamá ❤️');
    expect(ok(add('   ')).participants[0].queue[0].dedication).toBeUndefined();
    expect(add('x'.repeat(61))).toEqual({ ok: false, error: 'invalid' });
  });

  it('advance stores singerName and empty reaction/rating data on the turn', () => {
    const s = party({ participants: [person('Ana', [song('v1')])] });
    expect(ok(run(s, { type: 'start' })).turn).toMatchObject({ singerName: 'Ana', reactions: 0, recent: [], ratings: {} });
  });
});
