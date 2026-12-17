import { describe, expect, it } from 'vitest';
import { makeHandlers } from './handlers';
import { createMemoryStores } from './memoryStore';
import type { Deps } from './service';

function setup(check: Deps['checkVideo'] = async () => ({ ok: false, reason: 'not_found' }), env: Record<string, string | undefined> = { NODE_ENV: 'test' }) {
  const stores = createMemoryStores();
  let n = 0;
  const deps: Deps = {
    sessions: stores.sessions,
    catalog: stores.catalog,
    notify: async () => {},
    checkVideo: check,
    now: () => 1,
    rng: Math.random,
    newId: () => `id${++n}`,
  };
  return makeHandlers(() => deps, env);
}

const post = (body: unknown) => new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) });
const get = (url: string) => new Request(url);

describe('rutas API', () => {
  it('POST crear → código de 4 letras y llave', async () => {
    const h = setup();
    const res = await h.create();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.code).toMatch(/^[A-Z]{4}$/);
    expect(typeof body.hostKey).toBe('string');
  });

  it('beta cerrada: sin la clave no se crea la fiesta (401); con la clave sí', async () => {
    const h = setup(undefined, { NODE_ENV: 'production', PARTY_KEY: 'tacos-2026' });
    const without = await h.create(new Request('http://x/api/parties', { method: 'POST' }));
    expect(without.status).toBe(401);
    expect(await without.json()).toEqual({ error: 'need_key' });
    const wrong = await h.create(new Request('http://x/api/parties', { method: 'POST', headers: { 'x-party-key': 'nop' } }));
    expect(wrong.status).toBe(401);
    const ok = await h.create(new Request('http://x/api/parties', { method: 'POST', headers: { 'x-party-key': 'tacos-2026' } }));
    expect(ok.status).toBe(200);
  });

  it('GET fiesta inexistente → 404', async () => {
    const h = setup();
    expect((await h.view(get('http://x/api/parties/ZZZZ'), 'ZZZZ')).status).toBe(404);
  });

  it('GET vista existente con device', async () => {
    const h = setup();
    const { code } = await (await h.create()).json();
    await h.action(post({ action: { type: 'join', name: 'Ana' }, deviceId: 'd1' }), code);
    const res = await h.view(get(`http://x/api/parties/${code}?device=d1`), code);
    const { view } = await res.json();
    expect(view.status).toBe('lobby');
    expect(view.mine).toHaveLength(1);
  });

  it('acción con turnId viejo → 409; sin credenciales → 403', async () => {
    const h = setup();
    const { code, hostKey } = await (await h.create()).json();
    expect((await h.action(post({ action: { type: 'next', turnId: 'viejo' }, hostKey }), code)).status).toBe(409);
    expect((await h.action(post({ action: { type: 'start' } }), code)).status).toBe(403);
  });

  it('cuerpo inválido → 400', async () => {
    const h = setup();
    const { code } = await (await h.create()).json();
    const res = await h.action(new Request('http://x', { method: 'POST', body: 'no json' }), code);
    expect(res.status).toBe(400);
  });

  it('songs con link basura → 400 bad_link', async () => {
    const h = setup();
    const { code } = await (await h.create()).json();
    const res = await h.songs(post({ participantId: 'x', link: 'basura', deviceId: 'd1' }), code);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_link' });
  });

  it('catálogo con 1 letra → resultados vacíos', async () => {
    const h = setup();
    expect(await (await h.catalog(get('http://x/api/catalog?q=b'))).json()).toEqual({ results: [] });
  });

  it('songs passes the dedication through', async () => {
    const h = setup(async (videoId) => ({ ok: true, videoId, title: 'T', channel: 'C', thumbnail: '' }));
    const { code } = await (await h.create()).json();
    const joined = await (await h.action(post({ action: { type: 'join', name: 'Ana' }, deviceId: 'd1' }), code)).json();
    const participantId = joined.view.participants[0].id;
    const res = await h.songs(post({ participantId, videoId: 'aaaaaaaaaa1', deviceId: 'd1', dedication: 'Para ti' }), code);
    expect(res.status).toBe(200);
    expect((await res.json()).view.participants[0].queue[0].dedication).toBe('Para ti');
  });
});
