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
    expect(s.settings).toEqual({ ratingsEnabled: false, announcerVoice: true, rouletteMode: 'withSong', waitingMusic: true, musicLevel: 0 as const });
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

describe('tanda 2: reacciones, calificaciones e historial', () => {
  const people = () => [person('Ana', [song('a1')]), person('Beto', [song('b1')]), person('Caro')];
  const singingAna = (extra: Partial<PartyState> = {}) => {
    let s = ok(run(party({ participants: people(), ...extra }), { type: 'start' }));
    if (s.turn!.participantId !== 'Ana') throw new Error('rng 0 debería escoger a Ana');
    s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
    return ok(run(s, { type: 'startSong', turnId: s.turn!.id }));
  };
  const withRatings = { settings: { ratingsEnabled: true, announcerVoice: true, rouletteMode: 'withSong' as const, waitingMusic: true, musicLevel: 0 as const } };

  it('react adds to the count and to recent', () => {
    const s0 = singingAna();
    const s = ok(run(s0, { type: 'react', turnId: s0.turn!.id, emojis: ['👏', '🔥', '👏'] }, dev('Beto')));
    expect(s.turn!.reactions).toBe(3);
    expect(s.turn!.recent.map((r) => r.emoji)).toEqual(['👏', '🔥', '👏']);
    expect(new Set(s.turn!.recent.map((r) => r.id)).size).toBe(3);
  });

  it('react drops unknown emojis; only unknown → invalid; caps 20 per action', () => {
    const s0 = singingAna();
    const t = s0.turn!.id;
    expect(run(s0, { type: 'react', turnId: t, emojis: ['💩'] }, dev('Beto'))).toEqual({ ok: false, error: 'invalid' });
    expect(ok(run(s0, { type: 'react', turnId: t, emojis: ['💩', '🎉'] }, dev('Beto'))).turn!.reactions).toBe(1);
    expect(ok(run(s0, { type: 'react', turnId: t, emojis: Array(50).fill('👏') }, dev('Beto'))).turn!.reactions).toBe(20);
  });

  it('react keeps only the last 30 in recent', () => {
    let s = singingAna();
    for (let i = 0; i < 2; i++) s = ok(run(s, { type: 'react', turnId: s.turn!.id, emojis: Array(20).fill('❤️') }, dev('Beto')));
    expect(s.turn!.reactions).toBe(40);
    expect(s.turn!.recent).toHaveLength(30);
  });

  it('react outside singing or with an old turn is stale', () => {
    const spinning = ok(run(party({ participants: people() }), { type: 'start' }));
    expect(run(spinning, { type: 'react', turnId: spinning.turn!.id, emojis: ['👏'] }, dev('Beto'))).toEqual({ ok: false, error: 'stale' });
    const s0 = singingAna();
    expect(run(s0, { type: 'react', turnId: 'viejo', emojis: ['👏'] }, dev('Beto'))).toEqual({ ok: false, error: 'stale' });
  });

  it('rate stores one vote per device and can be changed', () => {
    const s0 = singingAna(withRatings);
    let s = ok(run(s0, { type: 'rate', turnId: s0.turn!.id, stars: 3 }, dev('Beto')));
    s = ok(run(s, { type: 'rate', turnId: s.turn!.id, stars: 5 }, dev('Beto')));
    s = ok(run(s, { type: 'rate', turnId: s.turn!.id, stars: 4 }, dev('Caro')));
    expect(s.turn!.ratings).toEqual({ 'dev-Beto': 5, 'dev-Caro': 4 });
  });

  it('rate: disabled → invalid, singer device → forbidden, bad stars → invalid, stale turn → stale', () => {
    const off = singingAna();
    expect(run(off, { type: 'rate', turnId: off.turn!.id, stars: 5 }, dev('Beto'))).toEqual({ ok: false, error: 'invalid' });
    const s0 = singingAna(withRatings);
    const t = s0.turn!.id;
    expect(run(s0, { type: 'rate', turnId: t, stars: 5 }, dev('Ana'))).toEqual({ ok: false, error: 'forbidden' });
    expect(run(s0, { type: 'rate', turnId: t, stars: 6 }, dev('Beto'))).toEqual({ ok: false, error: 'invalid' });
    expect(run(s0, { type: 'rate', turnId: t, stars: 2.5 }, dev('Beto'))).toEqual({ ok: false, error: 'invalid' });
    expect(run(s0, { type: 'rate', turnId: 'viejo', stars: 5 }, dev('Beto'))).toEqual({ ok: false, error: 'stale' });
  });

  it('rate also works while celebrating', () => {
    const s0 = singingAna(withRatings);
    const s = ok(run(s0, { type: 'songEnded', turnId: s0.turn!.id }));
    expect(ok(run(s, { type: 'rate', turnId: s.turn!.id, stars: 4 }, dev('Beto'))).turn!.ratings).toEqual({ 'dev-Beto': 4 });
  });

  it('next records the performance in history', () => {
    let s = singingAna(withRatings);
    const t = s.turn!.id;
    s = ok(run(s, { type: 'react', turnId: t, emojis: ['👏', '🔥', '🎉'] }, dev('Beto')));
    s = ok(run(s, { type: 'rate', turnId: t, stars: 5 }, dev('Beto')));
    s = ok(run(s, { type: 'songEnded', turnId: t }));
    s = ok(run(s, { type: 'rate', turnId: t, stars: 4 }, dev('Caro')));
    s = ok(run(s, { type: 'next', turnId: t }));
    expect(s.history).toEqual([
      { turnId: t, participantId: 'Ana', name: 'Ana', title: 'Canción a1', videoId: 'a1', reactions: 3, fans: [{ participantId: 'Beto', name: 'Beto', count: 3 }], ratingSum: 9, ratingCount: 2, skipped: false },
    ]);
  });

  it('skip while singing records a skipped performance; skip while spinning records nothing', () => {
    const s0 = singingAna();
    expect(ok(run(s0, { type: 'skip', turnId: s0.turn!.id })).history).toMatchObject([{ name: 'Ana', skipped: true }]);
    const spinning = ok(run(party({ participants: people() }), { type: 'start' }));
    expect(ok(run(spinning, { type: 'skip', turnId: spinning.turn!.id })).history).toEqual([]);
  });

  it('a singer removed during the celebration still gets their name in history', () => {
    let s = singingAna();
    const t = s.turn!.id;
    s = ok(run(s, { type: 'songEnded', turnId: t }));
    s = ok(run(s, { type: 'removeParticipant', participantId: 'Ana' }));
    s = ok(run(s, { type: 'next', turnId: t }));
    expect(s.history[0]).toMatchObject({ participantId: 'Ana', name: 'Ana' });
  });

  it('history keeps the dedication', () => {
    let s = singingAna();
    s.turn!.song!.dedication = 'Para mi mamá';
    const t = s.turn!.id;
    s = ok(run(s, { type: 'songEnded', turnId: t }));
    s = ok(run(s, { type: 'next', turnId: t }));
    expect(s.history[0].dedication).toBe('Para mi mamá');
  });
});

describe('ajustes: reiniciar y terminar con aplausos', () => {
  const singingWithAdmin = () => {
    let s = ok(run(party({ participants: [person('Ana', [song('a1')]), person('Beto', [], { isAdmin: true }), person('Caro')] }), { type: 'start' }));
    s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
    return ok(run(s, { type: 'startSong', turnId: s.turn!.id }));
  };

  it('restartSong (admin, while singing) marks fromStart and bumps restarts', () => {
    const s0 = singingWithAdmin();
    const s1 = ok(run(s0, { type: 'restartSong', turnId: s0.turn!.id }, dev('Beto')));
    expect(s1.turn).toMatchObject({ fromStart: true, restarts: 1, id: s0.turn!.id });
    expect(ok(run(s1, { type: 'restartSong', turnId: s0.turn!.id })).turn!.restarts).toBe(2);
    expect(run(s0, { type: 'restartSong', turnId: s0.turn!.id }, dev('Caro'))).toEqual({ ok: false, error: 'forbidden' });
    expect(run(s0, { type: 'restartSong', turnId: 'viejo' }, dev('Beto'))).toEqual({ ok: false, error: 'stale' });
  });

  it('an admin phone can end the song with applause (songEnded)', () => {
    const s0 = singingWithAdmin();
    const s = ok(run(s0, { type: 'songEnded', turnId: s0.turn!.id }, dev('Beto')));
    expect(s.status).toBe('celebrating');
    expect(run(s0, { type: 'songEnded', turnId: s0.turn!.id }, dev('Caro'))).toEqual({ ok: false, error: 'forbidden' });
  });
});

describe('tanda 3: modo parejo, elegir canción y posponer de verdad', () => {
  const everyone = { settings: { ratingsEnabled: false, announcerVoice: true, rouletteMode: 'everyone' as const, waitingMusic: true, musicLevel: 0 as const } };
  const meta = (v: string) => ({ videoId: v, title: `T ${v}`, channel: 'C', thumbnail: '' });

  it('someone without a song is picked: spinning → choosing, then adding a song starts the countdown', () => {
    // rng 0 → A (sin canción)
    let s = ok(run(party({ ...everyone, participants: [person('A'), person('B', [song('b')], { isAdmin: true })] }), { type: 'start' }));
    expect(s.turn).toMatchObject({ participantId: 'A', song: null });
    s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
    expect(s.status).toBe('choosing');
    // B agrega una canción: no cambia nada del turno
    s = ok(run(s, { type: 'addSong', participantId: 'B', song: meta('b2') }, dev('B')));
    expect(s.status).toBe('choosing');
    s = ok(run(s, { type: 'addSong', participantId: 'A', song: meta('a1') }, dev('A')));
    expect(s.status).toBe('countdown');
    expect(s.turn!.song).toMatchObject({ videoId: 'a1' });
    expect(s.participants[0].queue).toEqual([]);
  });

  it('an admin can skip someone who is choosing; it counts as their turn this round', () => {
    let s = ok(run(party({ ...everyone, participants: [person('A'), person('B', [song('b')], { isAdmin: true })] }), { type: 'start' }));
    s = ok(run(s, { type: 'beginCountdown', turnId: s.turn!.id }));
    s = ok(run(s, { type: 'skip', turnId: s.turn!.id }, dev('B')));
    expect(s.sungThisRound).toContain('A');
    expect(s.history).toEqual([]);
    expect(s.turn?.participantId).toBe('B');
  });

  it('setRouletteMode is admin-only and validates the value', () => {
    const s = party({ participants: [person('A', [], { isAdmin: true }), person('B')] });
    expect(ok(run(s, { type: 'setRouletteMode', mode: 'everyone' }, dev('A'))).settings.rouletteMode).toBe('everyone');
    expect(run(s, { type: 'setRouletteMode', mode: 'everyone' }, dev('B'))).toEqual({ ok: false, error: 'forbidden' });
    expect(run(s, { type: 'setRouletteMode', mode: 'x' as never })).toEqual({ ok: false, error: 'invalid' });
  });

  it('setSetting accepts waitingMusic', () => {
    expect(ok(run(party(), { type: 'setSetting', key: 'waitingMusic', value: false })).settings.waitingMusic).toBe(false);
  });

  it('unpostpone (admin) puts someone back; if the party was waiting it spins again', () => {
    const base = party({ status: 'waiting', participants: [person('A', [song('a')], { postponed: true }), person('B', [], { isAdmin: true })] });
    expect(run(base, { type: 'unpostpone', participantId: 'A' }, dev('A'))).toEqual({ ok: false, error: 'forbidden' });
    const s = ok(run(base, { type: 'unpostpone', participantId: 'A' }, dev('B')));
    expect(s.participants[0].postponed).toBe(false);
    expect(s.status).toBe('spinning');
  });

  it('upgrade fills the new settings', () => {
    const old = party() as Partial<PartyState>;
    (old as { settings: unknown }).settings = { ratingsEnabled: true, announcerVoice: false };
    expect(upgrade(old as PartyState).settings).toEqual({ ratingsEnabled: true, announcerVoice: false, rouletteMode: 'withSong', waitingMusic: true, musicLevel: 0 as const });
  });
});

describe('tanda 3: avisos de canciones agregadas', () => {
  it('addSong records who added what (last 5), for a discreet notice on the TV', () => {
    let s = party({ status: 'waiting', paused: true, participants: [person('Ana'), person('Beto')] });
    const shared = ctx();
    for (let i = 0; i < 6; i++) {
      s = ok(applyAction(s, { type: 'addSong', participantId: i % 2 ? 'Beto' : 'Ana', song: { videoId: `v${i}`, title: `T${i}`, channel: 'c', thumbnail: '' } }, dev(i % 2 ? 'Beto' : 'Ana'), shared));
    }
    expect(s.recentAdds).toHaveLength(5);
    expect(s.recentAdds.at(-1)).toMatchObject({ participantId: 'Beto', name: 'Beto', title: 'T5', videoId: 'v5', at: 1000 });
    expect(new Set(s.recentAdds.map((a) => a.id)).size).toBe(5);
  });
});
