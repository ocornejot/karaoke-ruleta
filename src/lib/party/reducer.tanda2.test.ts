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

describe('tanda 2: video que falla', () => {
  const singing = (queueA = [song('a1'), song('a2')]) => {
    let s = ok(run(party({ participants: [person('A', queueA), person('B', [song('b1')])] }), { type: 'start' }));
    s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
    return ok(run(s, { type: 'startSong', turnId: s.turn!.id }));
  };

  it('keeps the failed song first in the queue, marked invalid, and records lastFailure', () => {
    const s0 = singing();
    const s = ok(run(s0, { type: 'videoFailed', turnId: s0.turn!.id }));
    expect(s.turn).toMatchObject({ participantId: 'A', song: { videoId: 'a2' } });
    expect(s.participants[0].queue).toMatchObject([{ videoId: 'a1', invalid: true }]);
    expect(s.lastFailure).toEqual({ participantId: 'A', title: 'Canción a1', at: 1000 });
  });

  it('with a full queue the failed song is dropped but lastFailure is still set', () => {
    const ten = Array.from({ length: 10 }, (_, i) => song(`q${i}`));
    let s0 = singing([song('a1'), ...ten.slice(0, 9)]);
    s0 = ok(run(s0, { type: 'addSong', participantId: 'A', song: { videoId: 'q9', title: 'x', channel: 'c', thumbnail: '' } }, dev('A')));
    expect(s0.participants[0].queue).toHaveLength(10);
    const s = ok(run(s0, { type: 'videoFailed', turnId: s0.turn!.id }));
    expect(s.participants[0].queue.some((q) => q.videoId === 'a1')).toBe(false);
    expect(s.lastFailure?.participantId).toBe('A');
  });

  it('dismissFailure: owner device or admin clears it, anyone else is forbidden', () => {
    const base = party({
      participants: [person('A'), person('B'), person('C', [], { isAdmin: true })],
      lastFailure: { participantId: 'A', title: 't', at: 1 },
    });
    expect(ok(run(base, { type: 'dismissFailure' }, dev('A'))).lastFailure).toBeNull();
    expect(ok(run(base, { type: 'dismissFailure' }, dev('C'))).lastFailure).toBeNull();
    expect(run(base, { type: 'dismissFailure' }, dev('B'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('addSong by the failed participant clears lastFailure; by someone else keeps it', () => {
    const base = party({ status: 'waiting', paused: true, participants: [person('A'), person('B')], lastFailure: { participantId: 'A', title: 't', at: 1 } });
    const meta = { videoId: 'n1', title: 'n', channel: 'c', thumbnail: '' };
    expect(ok(run(base, { type: 'addSong', participantId: 'B', song: meta }, dev('B'))).lastFailure).not.toBeNull();
    expect(ok(run(base, { type: 'addSong', participantId: 'A', song: meta }, dev('A'))).lastFailure).toBeNull();
  });
});
