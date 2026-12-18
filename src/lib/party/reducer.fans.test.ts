import { describe, expect, it } from 'vitest';
import { applyAction } from './reducer';
import { ctx, party, person, song } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const dev = (name: string): Actor => ({ kind: 'device', deviceId: `dev-${name}` });
function ok(r: Result): PartyState {
  if (!r.ok) throw new Error(`esperaba ok, fue ${r.error}`);
  return r.state;
}
const run = (s: PartyState, a: PartyAction, actor: Actor = { kind: 'host' }) => applyAction(s, a, actor, ctx());

/** Ana canta; Beto y Caro reaccionan. */
function singingAna(extra: Parameters<typeof party>[0] = {}) {
  let s = ok(run(party({ participants: [person('Ana', [song('a1')]), person('Beto', [song('b1')]), person('Caro')], ...extra }), { type: 'start' }));
  s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
  return ok(run(s, { type: 'startSong', turnId: s.turn!.id }));
}
const react = (s: PartyState, who: string, n: number, participantId?: string) =>
  ok(run(s, { type: 'react', turnId: s.turn!.id, emojis: Array(n).fill('👏'), ...(participantId ? { participantId } : {}) }, dev(who)));

describe('fans: quién le echa más porras a cada canción', () => {
  it('counts reactions per person, most first', () => {
    let s = singingAna();
    s = react(s, 'Beto', 2);
    s = react(s, 'Caro', 5);
    s = react(s, 'Beto', 1);
    expect(s.turn!.fans).toEqual([
      { participantId: 'Caro', name: 'Caro', count: 5 },
      { participantId: 'Beto', name: 'Beto', count: 3 },
    ]);
  });

  it('the singer reacting to their own song is not a fan (but still counts as a reaction)', () => {
    let s = singingAna();
    s = react(s, 'Ana', 4);
    expect(s.turn!.reactions).toBe(4);
    expect(s.turn!.fans ?? []).toEqual([]);
  });

  it('a phone with two people credits the one it says, if it is theirs; otherwise its first person', () => {
    const two = { participants: [person('Ana', [song('a1')]), person('Beto'), person('Lalo', [], { deviceId: 'dev-Beto' })] };
    let s = singingAna(two);
    s = react(s, 'Beto', 2, 'Lalo');
    s = react(s, 'Beto', 1, 'Ana'); // Ana no es de ese cel: va para Beto
    expect(s.turn!.fans).toEqual([
      { participantId: 'Lalo', name: 'Lalo', count: 2 },
      { participantId: 'Beto', name: 'Beto', count: 1 },
    ]);
  });

  it('a phone with nobody joined still reacts, but is not credited', () => {
    let s = singingAna();
    s = react(s, 'Nadie', 3);
    expect(s.turn!.reactions).toBe(3);
    expect(s.turn!.fans ?? []).toEqual([]);
  });

  it('the fans are saved with the performance', () => {
    let s = singingAna();
    const t = s.turn!.id;
    s = react(s, 'Caro', 2);
    s = ok(run(s, { type: 'songEnded', turnId: t }));
    s = ok(run(s, { type: 'next', turnId: t }));
    expect(s.history[0].fans).toEqual([{ participantId: 'Caro', name: 'Caro', count: 2 }]);
  });

  it('changing the song starts the fans from zero', () => {
    let s = singingAna();
    s = react(s, 'Caro', 2);
    s = ok(run(s, { type: 'changeSong', turnId: s.turn!.id }));
    expect(s.turn!.fans ?? []).toEqual([]);
  });
});

describe('el admin le aparta canción a alguien', () => {
  const meta = { videoId: 'n1', title: 'Nueva', channel: 'c', thumbnail: '' };
  const base = () => party({ participants: [person('Ana', [], { isAdmin: true }), person('Beto'), person('Caro')] });

  it('an admin can add a song to someone else’s queue', () => {
    const s = ok(run(base(), { type: 'addSong', participantId: 'Beto', song: meta }, dev('Ana')));
    expect(s.participants.find((p) => p.id === 'Beto')!.queue.map((q) => q.videoId)).toEqual(['n1']);
  });

  it('someone who is not admin cannot', () => {
    expect(run(base(), { type: 'addSong', participantId: 'Beto', song: meta }, dev('Caro'))).toEqual({ ok: false, error: 'forbidden' });
  });
});
