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

const people = () => [person('Ana', [], { isAdmin: true }), person('Beto', [song('b2'), song('b3')]), person('Caro', [song('c')])];
const singing = (status: 'singing' | 'countdown' = 'singing') =>
  party({ status, participants: people(), turn: turn('Beto', song('mal'), { id: 't1', reactions: 5, restarts: 1, fromStart: true }) });

describe('cambiar canción (se equivocó de canción)', () => {
  it('el admin la cambia mientras canta: se tira la equivocada y pasa a elegir otra, sin perder el turno', () => {
    const s = ok(run(singing(), { type: 'changeSong', turnId: 't1' }, dev('Ana')));
    expect(s.status).toBe('choosing');
    expect(s.turn).toMatchObject({ id: 't1', participantId: 'Beto', song: null, changing: true, reactions: 0 });
    expect(s.turn!.fromStart).toBeFalsy();
    expect(s.turn!.restarts ?? 0).toBe(0);
    expect(s.sungThisRound).toEqual([]);
    expect(s.history).toEqual([]);
    expect(s.participants[1].queue.map((q) => q.videoId)).toEqual(['b2', 'b3']);
  });

  it('también durante la cuenta regresiva; la tele (host) también puede', () => {
    expect(ok(run(singing('countdown'), { type: 'changeSong', turnId: 't1' })).status).toBe('choosing');
  });

  it('solo el admin; y solo en cuenta regresiva o cantando', () => {
    expect(run(singing(), { type: 'changeSong', turnId: 't1' }, dev('Beto'))).toEqual({ ok: false, error: 'forbidden' });
    expect(run(singing(), { type: 'changeSong', turnId: 'otro' })).toEqual({ ok: false, error: 'stale' });
    const cel = party({ status: 'celebrating', participants: people(), turn: turn('Beto', song('x'), { id: 't1' }) });
    expect(run(cel, { type: 'changeSong', turnId: 't1' })).toEqual({ ok: false, error: 'stale' });
  });

  it('elige una de sus canciones apartadas → arranca la cuenta regresiva con esa', () => {
    const choosing = ok(run(singing(), { type: 'changeSong', turnId: 't1' }));
    const s = ok(run(choosing, { type: 'chooseSong', participantId: 'Beto', songId: 's-b3' }, dev('Beto')));
    expect(s.status).toBe('countdown');
    expect(s.turn).toMatchObject({ id: 't1', song: { videoId: 'b3' } });
    expect(s.turn!.changing).toBeFalsy();
    expect(s.participants[1].queue.map((q) => q.videoId)).toEqual(['b2']);
  });

  it('el admin puede elegirla por él; otra persona no', () => {
    const choosing = ok(run(singing(), { type: 'changeSong', turnId: 't1' }));
    expect(ok(run(choosing, { type: 'chooseSong', participantId: 'Beto', songId: 's-b2' }, dev('Ana'))).status).toBe('countdown');
    expect(run(choosing, { type: 'chooseSong', participantId: 'Beto', songId: 's-b2' }, dev('Caro'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('chooseSong solo vale para quien está eligiendo y con una canción suya válida', () => {
    const choosing = ok(run(singing(), { type: 'changeSong', turnId: 't1' }));
    expect(run(choosing, { type: 'chooseSong', participantId: 'Caro', songId: 's-c' })).toEqual({ ok: false, error: 'stale' });
    expect(run(choosing, { type: 'chooseSong', participantId: 'Beto', songId: 'nope' })).toEqual({ ok: false, error: 'not_found' });
    expect(run(singing(), { type: 'chooseSong', participantId: 'Beto', songId: 's-b2' })).toEqual({ ok: false, error: 'stale' });
  });

  it('si aparta una nueva mientras elige, canta esa nueva (no la primera de su lista)', () => {
    const choosing = ok(run(singing(), { type: 'changeSong', turnId: 't1' }));
    const s = ok(run(choosing, { type: 'addSong', participantId: 'Beto', song: { videoId: 'nueva', title: 'La buena', channel: '', thumbnail: '' } }, dev('Beto')));
    expect(s.status).toBe('countdown');
    expect(s.turn!.song).toMatchObject({ videoId: 'nueva' });
    expect(s.participants[1].queue.map((q) => q.videoId)).toEqual(['b2', 'b3']);
  });
});
