import { describe, expect, it } from 'vitest';
import { makeHandlers } from './handlers';
import { createMemoryStores } from './memoryStore';
import type { Deps } from './service';

function setup() {
  const stores = createMemoryStores();
  let n = 0;
  const deps: Deps = {
    sessions: stores.sessions,
    catalog: stores.catalog,
    notify: async () => {},
    checkVideo: async () => ({ ok: false, reason: 'not_found' }),
    now: () => 1,
    rng: Math.random,
    newId: () => `id${++n}`,
  };
  return makeHandlers(() => deps);
}

const post = (body: unknown) => new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) });
const get = (url: string) => new Request(url);

describe('rutas API', () => {
  it('POST crear → código de 4 letras y llave', async () => {
    const h = setup();
    const res = await h.create(post({}));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.code).toMatch(/^[A-Z]{4}$/);
    expect(typeof body.hostKey).toBe('string');
  });

  it('GET fiesta inexistente → 404', async () => {
    const h = setup();
    expect((await h.view(get('http://x/api/parties/ZZZZ'), 'ZZZZ')).status).toBe(404);
  });

  it('GET vista existente con device', async () => {
    const h = setup();
    const { code } = await (await h.create(post({}))).json();
    await h.action(post({ action: { type: 'join', name: 'Ana' }, deviceId: 'd1' }), code);
    const res = await h.view(get(`http://x/api/parties/${code}?device=d1`), code);
    const { view } = await res.json();
    expect(view.status).toBe('lobby');
    expect(view.mine).toHaveLength(1);
  });

  it('acción con turnId viejo → 409; sin credenciales → 403', async () => {
    const h = setup();
    const { code, hostKey } = await (await h.create(post({}))).json();
    expect((await h.action(post({ action: { type: 'next', turnId: 'viejo' }, hostKey }), code)).status).toBe(409);
    expect((await h.action(post({ action: { type: 'start' } }), code)).status).toBe(403);
  });

  it('cuerpo inválido → 400', async () => {
    const h = setup();
    const { code } = await (await h.create(post({}))).json();
    const res = await h.action(new Request('http://x', { method: 'POST', body: 'no json' }), code);
    expect(res.status).toBe(400);
  });

  it('songs con link basura → 400 bad_link', async () => {
    const h = setup();
    const { code } = await (await h.create(post({}))).json();
    const res = await h.songs(post({ participantId: 'x', link: 'basura', deviceId: 'd1' }), code);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_link' });
  });

  it('catálogo con 1 letra → resultados vacíos', async () => {
    const h = setup();
    expect(await (await h.catalog(get('http://x/api/catalog?q=b'))).json()).toEqual({ results: [] });
  });
});
