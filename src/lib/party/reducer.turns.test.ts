import { describe, expect, it } from 'vitest';
import { applyAction } from './reducer';
import { ctx, party, person, song } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const host: Actor = { kind: 'host' };
const admin: Actor = { kind: 'device', deviceId: 'dev-ADMIN' };
const meta = (v: string) => ({ videoId: v, title: `T ${v}`, channel: 'C', thumbnail: '' });

function ok(r: Result): PartyState {
  if (!r.ok) throw new Error(`esperaba ok, fue ${r.error}`);
  return r.state;
}
const c = ctx(0);
const run = (s: PartyState, a: PartyAction, actor: Actor = host) => applyAction(s, a, actor, c);
const step = (s: PartyState, a: PartyAction, actor: Actor = host) => ok(run(s, a, actor));
const turnId = (s: PartyState) => s.turn!.id;

const ab = () =>
  party({
    participants: [
      person('A', [song('a1'), song('a2')]),
      person('B', [song('b1')]),
      person('ADMIN', [], { isAdmin: true, deviceId: 'dev-ADMIN' }),
    ],
  });

describe('flujo de turnos', () => {
  it('recorrido completo A → B', () => {
    let s = step(ab(), { type: 'start' });
    expect(s.status).toBe('spinning');
    // la rueda muestra a quienes faltan en la ronda, también a ADMIN aunque no tenga canción
    expect(s.turn).toMatchObject({ participantId: 'A', song: { videoId: 'a1' }, candidates: ['A', 'B', 'ADMIN'] });
    expect(s.participants[0].queue.map((q) => q.videoId)).toEqual(['a2']);

    s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
    expect(s.status).toBe('countdown');
    s = step(s, { type: 'startSong', turnId: turnId(s) });
    expect(s.status).toBe('singing');
    s = step(s, { type: 'songEnded', turnId: turnId(s) });
    expect(s.status).toBe('celebrating');
    expect(s.sungThisRound).toEqual(['A']);
    s = step(s, { type: 'next', turnId: turnId(s) });
    expect(s.status).toBe('spinning');
    expect(s.turn).toMatchObject({ participantId: 'B', candidates: ['B', 'ADMIN'] });
    // ADMIN aún no canta (no tiene canción): B no es el último de la ronda, así que la ruleta sí gira.
    expect(s.turn!.lastOfRound).toBeFalsy();
  });

  it('start solo desde lobby', () => {
    const s = step(ab(), { type: 'start' });
    expect(run(s, { type: 'start' })).toEqual({ ok: false, error: 'stale' });
  });

  it('acción de tiempo repetida o con turnId viejo → stale sin cambios', () => {
    let s = step(ab(), { type: 'start' });
    const t = turnId(s);
    s = step(s, { type: 'beginCountdown', turnId: t });
    expect(run(s, { type: 'beginCountdown', turnId: t })).toEqual({ ok: false, error: 'stale' });
    s = step(s, { type: 'startSong', turnId: t });
    s = step(s, { type: 'songEnded', turnId: t });
    s = step(s, { type: 'next', turnId: t });
    expect(run(s, { type: 'next', turnId: t })).toEqual({ ok: false, error: 'stale' });
    expect(run(s, { type: 'beginCountdown', turnId: 'viejo' })).toEqual({ ok: false, error: 'stale' });
  });

  it('quitar al que está cantando termina su turno sin contarlo', () => {
    let s = step(ab(), { type: 'start' });
    s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
    s = step(s, { type: 'startSong', turnId: turnId(s) });
    s = step(s, { type: 'removeParticipant', participantId: 'A' }, admin);
    expect(s.participants.map((p) => p.id)).not.toContain('A');
    expect(s.sungThisRound).not.toContain('A');
    expect(s.status).toBe('spinning');
    expect(s.turn?.participantId).toBe('B');
  });

  it('saltar cuenta como cantado y no celebra', () => {
    let s = step(ab(), { type: 'start' });
    s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
    s = step(s, { type: 'startSong', turnId: turnId(s) });
    s = step(s, { type: 'skip', turnId: turnId(s) }, admin);
    expect(s.sungThisRound).toEqual(['A']);
    expect(s.status).toBe('spinning');
    expect(s.turn?.participantId).toBe('B');
  });

  it('video falla → prueba la siguiente canción del mismo participante', () => {
    let s = step(ab(), { type: 'start' });
    const first = turnId(s);
    s = step(s, { type: 'beginCountdown', turnId: first });
    s = step(s, { type: 'startSong', turnId: first });
    s = step(s, { type: 'videoFailed', turnId: first });
    expect(s.status).toBe('singing');
    expect(s.turn).toMatchObject({ participantId: 'A', song: { videoId: 'a2' }, candidates: ['A'] });
    expect(turnId(s)).not.toBe(first);
    expect(s.participants[0].queue).toMatchObject([{ videoId: 'a1', invalid: true }]);
  });

  it('video falla sin otra canción → no pierde el turno y sigue otro', () => {
    let s = step(party({ participants: [person('A', [song('a1')]), person('B', [song('b1')])] }), { type: 'start' });
    s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
    s = step(s, { type: 'startSong', turnId: turnId(s) });
    s = step(s, { type: 'videoFailed', turnId: turnId(s) });
    expect(s.sungThisRound).toEqual([]);
    expect(s.turn?.participantId).toBe('B');
  });

  it('sin canciones espera, y agregar una arranca la ruleta', () => {
    let s = step(party({ participants: [person('A'), person('B')] }), { type: 'start' });
    expect(s).toMatchObject({ status: 'waiting', turn: null, reminder: ['A', 'B'] });
    s = step(s, { type: 'addSong', participantId: 'A', song: meta('x') });
    expect(s.status).toBe('spinning');
    expect(s.turn?.participantId).toBe('A');
  });

  it('en pausa no arranca sola; al reanudar sí', () => {
    let s = step(party({ participants: [person('A')] }), { type: 'start' });
    s = step(s, { type: 'pause' });
    s = step(s, { type: 'addSong', participantId: 'A', song: meta('x') });
    expect(s.status).toBe('waiting');
    s = step(s, { type: 'resume' });
    expect(s.status).toBe('spinning');
  });

  it('pospuesto no sale en la ruleta y sigue pospuesto', () => {
    const base = party({ participants: [person('A', [song('a')]), person('B', [song('b')]), person('C', [song('c')])] });
    let s = step(base, { type: 'postpone', participantId: 'B' });
    s = step(s, { type: 'start' });
    expect(s.turn?.candidates).toEqual(['A', 'C']);
    // sigue pospuesto hasta que un admin lo regrese
    expect(s.participants.find((p) => p.id === 'B')?.postponed).toBe(true);
  });

  it('fin de ronda: espera a quien no tiene canción; si lo posponen, empieza la ronda 2', () => {
    let s = party({
      participants: [person('A', [song('a1'), song('a2')]), person('B', [song('b1'), song('b2')]), person('C')],
      sungThisRound: ['B'],
    });
    s = step(s, { type: 'start' });
    s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
    s = step(s, { type: 'startSong', turnId: turnId(s) });
    s = step(s, { type: 'songEnded', turnId: turnId(s) });
    s = step(s, { type: 'next', turnId: turnId(s) });
    expect(s.status).toBe('waiting');
    expect(s.round).toBe(1);
    expect(s.reminder).toEqual(['C']);
    s = step(s, { type: 'postpone', participantId: 'C' });
    expect(s.round).toBe(2);
    expect(s.status).toBe('spinning');
    expect(s.sungThisRound).toEqual([]);
  });
});

describe('cambio de ronda', () => {
  it('quien cerró la ronda no abre la siguiente (3+ personas)', () => {
    const three = party({ participants: [person('A', [song('a1'), song('a2')]), person('B', [song('b1'), song('b2')]), person('C', [song('c1'), song('c2')])] });
    // el azar escoge al primero en la ronda 1 (A, B, C) y al último al abrir la ronda 2: sin la regla saldría C otra vez
    const rolls = [0, 0, 0, 0.99];
    let n = 0;
    const cx = { ...ctx(0), rng: () => rolls[Math.min(n++, rolls.length - 1)] };
    const step = (st: PartyState, a: PartyAction) => ok(applyAction(st, a, host, cx));
    let s = step(three, { type: 'start' });
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(s.turn!.participantId);
      if (i === 3) break;
      s = step(s, { type: 'beginCountdown', turnId: turnId(s) });
      s = step(s, { type: 'startSong', turnId: turnId(s) });
      s = step(s, { type: 'songEnded', turnId: turnId(s) });
      s = step(s, { type: 'next', turnId: turnId(s) });
    }
    expect(order.slice(0, 3)).toEqual(['A', 'B', 'C']);
    expect(order[3]).not.toBe('C');
    expect(s.turn!.candidates).not.toContain(order[2]);
  });
});
