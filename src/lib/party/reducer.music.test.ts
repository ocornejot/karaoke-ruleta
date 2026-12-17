import { describe, expect, it } from 'vitest';
import { applyAction, upgrade } from './reducer';
import { ctx, party, person } from './testkit';
import type { Actor, PartyAction, PartyState, Result } from './types';

const host: Actor = { kind: 'host' };
const dev = (name: string): Actor => ({ kind: 'device', deviceId: `dev-${name}` });
const run = (s: PartyState, a: PartyAction, actor: Actor = host): Result => applyAction(s, a, actor, ctx());

describe('bajarle a la música de fondo', () => {
  const s = () => party({ status: 'waiting', participants: [person('Ana', [], { isAdmin: true }), person('Beto')] });

  it('empieza en normal (0), también en fiestas viejas', () => {
    expect(s().settings.musicLevel ?? 0).toBe(0);
    const old = { ...s(), settings: { ratingsEnabled: false, announcerVoice: true, rouletteMode: 'withSong', waitingMusic: true } } as unknown as PartyState;
    expect(upgrade(old).settings.musicLevel).toBe(0);
  });

  it('el admin o la tele la bajan uno o dos niveles; un participante no', () => {
    const r1 = run(s(), { type: 'setMusicLevel', level: 2 }, dev('Ana'));
    expect(r1.ok && r1.state.settings.musicLevel).toBe(2);
    const r2 = run(s(), { type: 'setMusicLevel', level: 1 });
    expect(r2.ok && r2.state.settings.musicLevel).toBe(1);
    expect(run(s(), { type: 'setMusicLevel', level: 1 }, dev('Beto'))).toEqual({ ok: false, error: 'forbidden' });
  });

  it('solo 0, 1 o 2', () => {
    expect(run(s(), { type: 'setMusicLevel', level: 3 })).toEqual({ ok: false, error: 'invalid' });
    expect(run(s(), { type: 'setMusicLevel', level: -1 })).toEqual({ ok: false, error: 'invalid' });
  });
});
