import { describe, expect, it } from 'vitest';
import { applyAction, initialState } from './reducer';
import { ctx, party, person, song } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const host: Actor = { kind: 'host' };
const dev = (id: string): Actor => ({ kind: 'device', deviceId: id });
const sys: Actor = { kind: 'system' };
const meta = (v: string) => ({ videoId: v, title: `T ${v}`, channel: 'C', thumbnail: '' });

function ok(r: Result): PartyState {
  if (!r.ok) throw new Error(`esperaba ok, fue ${r.error}`);
  return r.state;
}
const run = (s: PartyState, a: PartyAction, actor: Actor) => applyAction(s, a, actor, ctx());

describe('initialState', () => {
  it('empieza en lobby con 10 s y ronda 1', () => {
    expect(initialState('ABCD', 5)).toMatchObject({ code: 'ABCD', status: 'lobby', countdownSeconds: 10, round: 1, participants: [] });
  });
});

describe('join', () => {
  it('crea participante con nombre recortado y deviceId del actor', () => {
    const s = ok(run(party(), { type: 'join', name: '  Tía Carmen  ' }, dev('d1')));
    expect(s.participants[0]).toMatchObject({ name: 'Tía Carmen', deviceId: 'd1', isAdmin: false, postponed: false, queue: [] });
  });

  it.each(['   ', 'x'.repeat(31)])('rechaza nombre inválido %#', (name) => {
    expect(run(party(), { type: 'join', name }, dev('d1'))).toEqual({ ok: false, error: 'invalid' });
  });

  it('limita a 50 participantes', () => {
    const ps = Array.from({ length: 50 }, (_, i) => person(`P${i}`));
    expect(run(party({ participants: ps }), { type: 'join', name: 'Uno más' }, dev('d1'))).toEqual({ ok: false, error: 'too_many' });
  });

  it('permite varios participantes desde el mismo celular', () => {
    let s = ok(run(party(), { type: 'join', name: 'Yo' }, dev('d1')));
    s = ok(run(s, { type: 'join', name: 'Abuelita' }, dev('d1')));
    expect(s.participants.map((p) => p.deviceId)).toEqual(['d1', 'd1']);
  });
});

describe('canciones', () => {
  const base = () => party({ participants: [person('A'), person('B')] });

  it('el dueño agrega al final', () => {
    let s = ok(run(base(), { type: 'addSong', participantId: 'A', song: meta('v1') }, dev('dev-A')));
    s = ok(run(s, { type: 'addSong', participantId: 'A', song: meta('v2') }, dev('dev-A')));
    expect(s.participants[0].queue.map((q) => q.videoId)).toEqual(['v1', 'v2']);
    expect(s.participants[0].queue[0].id).toBeTruthy();
  });

  it('máximo 10 canciones', () => {
    const s = party({ participants: [person('A', Array.from({ length: 10 }, (_, i) => song(`v${i}`)))] });
    expect(run(s, { type: 'addSong', participantId: 'A', song: meta('nuevo') }, dev('dev-A'))).toEqual({ ok: false, error: 'queue_full' });
  });

  it('no permite repetir canción en la propia lista', () => {
    const s = party({ participants: [person('A', [song('v1')])] });
    expect(run(s, { type: 'addSong', participantId: 'A', song: meta('v1') }, dev('dev-A'))).toEqual({ ok: false, error: 'duplicate' });
  });

  it('otro celular no admin no puede agregar', () => {
    expect(run(base(), { type: 'addSong', participantId: 'A', song: meta('v1') }, dev('dev-B'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('participante inexistente → not_found', () => {
    expect(run(base(), { type: 'addSong', participantId: 'Z', song: meta('v1') }, host)).toEqual({ ok: false, error: 'not_found' });
  });

  it('reordena con permutación exacta', () => {
    const s = party({ participants: [person('A', [song('1'), song('2'), song('3')])] });
    const r = ok(run(s, { type: 'reorderQueue', participantId: 'A', songIds: ['s-3', 's-1', 's-2'] }, dev('dev-A')));
    expect(r.participants[0].queue.map((q) => q.videoId)).toEqual(['3', '1', '2']);
    expect(run(s, { type: 'reorderQueue', participantId: 'A', songIds: ['s-3', 's-1'] }, dev('dev-A'))).toEqual({ ok: false, error: 'invalid' });
    expect(run(s, { type: 'reorderQueue', participantId: 'A', songIds: ['s-3', 's-1', 's-9'] }, dev('dev-A'))).toEqual({ ok: false, error: 'invalid' });
  });

  it('un admin puede borrar canción ajena', () => {
    const s = party({ participants: [person('A', [song('1')]), person('B', [], { isAdmin: true })] });
    const r = ok(run(s, { type: 'removeSong', participantId: 'A', songId: 's-1' }, dev('dev-B')));
    expect(r.participants[0].queue).toEqual([]);
  });
});

describe('permisos de anfitrión y admin', () => {
  const base = () => party({ participants: [person('A'), person('B')] });

  it('solo el host hace admins, y el admin puede quitar participantes', () => {
    expect(run(base(), { type: 'setAdmin', participantId: 'A', isAdmin: true }, dev('dev-A'))).toEqual({ ok: false, error: 'forbidden' });
    const s = ok(run(base(), { type: 'setAdmin', participantId: 'A', isAdmin: true }, host));
    const r = ok(run(s, { type: 'removeParticipant', participantId: 'B' }, dev('dev-A')));
    expect(r.participants.map((p) => p.id)).toEqual(['A']);
  });

  it('un no admin no puede quitar participantes', () => {
    expect(run(base(), { type: 'removeParticipant', participantId: 'B' }, dev('dev-A'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('cuenta regresiva entre 3 y 60', () => {
    expect(run(base(), { type: 'setCountdown', seconds: 2 }, host)).toEqual({ ok: false, error: 'invalid' });
    expect(run(base(), { type: 'setCountdown', seconds: 61 }, host)).toEqual({ ok: false, error: 'invalid' });
    expect(ok(run(base(), { type: 'setCountdown', seconds: 15 }, host)).countdownSeconds).toBe(15);
  });

  it('markInvalid solo para system y marca en todas las colas', () => {
    const s = party({ participants: [person('A', [song('X'), song('Y')]), person('B', [song('X')])] });
    expect(run(s, { type: 'markInvalid', videoIds: ['X'] }, host)).toEqual({ ok: false, error: 'forbidden' });
    const r = ok(run(s, { type: 'markInvalid', videoIds: ['X'] }, sys));
    expect(r.participants[0].queue.map((q) => !!q.invalid)).toEqual([true, false]);
    expect(r.participants[1].queue[0].invalid).toBe(true);
  });

  it('system no puede hacer otras acciones', () => {
    expect(run(base(), { type: 'join', name: 'x' }, sys)).toEqual({ ok: false, error: 'forbidden' });
  });
});

describe('inmutabilidad', () => {
  it('no muta el estado de entrada', () => {
    const s = party({ participants: [person('A', [song('1'), song('2')])] });
    const before = structuredClone(s);
    run(s, { type: 'addSong', participantId: 'A', song: meta('v3') }, dev('dev-A'));
    run(s, { type: 'reorderQueue', participantId: 'A', songIds: ['s-2', 's-1'] }, dev('dev-A'));
    run(s, { type: 'markInvalid', videoIds: ['1'] }, sys);
    expect(s).toEqual(before);
  });
});
