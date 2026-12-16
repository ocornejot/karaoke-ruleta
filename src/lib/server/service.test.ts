import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryStores } from './memoryStore';
import { addSong, createParty, dispatch, getView, revalidateUpcoming, searchCatalog, type Deps } from './service';
import type { VideoCheck } from '../youtube/oembed';
import { normalize } from './store';

const V1 = 'aaaaaaaaaa1';
const V2 = 'bbbbbbbbbb2';
const BAD = 'cccccccccc3';

function setup() {
  const stores = createMemoryStores();
  const videos: Record<string, VideoCheck> = {
    [V1]: { ok: true, videoId: V1, title: 'La Bikina (Karaoke)', channel: 'KaraokeMX', thumbnail: 't1' },
    [V2]: { ok: true, videoId: V2, title: 'Cancion de amor', channel: 'Pistas', thumbnail: 't2' },
    [BAD]: { ok: false, reason: 'not_embeddable' },
  };
  const notified: string[] = [];
  const events: unknown[] = [];
  let n = 0;
  const deps: Deps = {
    sessions: stores.sessions,
    catalog: stores.catalog,
    notify: async (code, event) => {
      notified.push(code);
      events.push(event);
    },
    checkVideo: async (id) => videos[id] ?? { ok: false, reason: 'not_found' },
    now: () => 1000,
    rng: () => 0,
    newId: () => `id${++n}`,
  };
  return { deps, stores, videos, notified, events };
}

async function partyWith(deps: Deps, names: string[], device = 'd1') {
  const { code, hostKey } = await createParty(deps);
  for (const name of names) await dispatch(deps, code, { type: 'join', name }, { deviceId: device });
  const view = (await getView(deps, code, device))!;
  return { code, hostKey, ids: view.participants.map((p) => p.id) };
}

describe('service', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('normalize quita acentos, mayúsculas y espacios extra', () => {
    expect(normalize('  Canción   DE Amor ')).toBe('cancion de amor');
  });

  it('crea fiesta y valida la llave del anfitrión', async () => {
    const { code, hostKey } = await createParty(t.deps);
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect((await getView(t.deps, code, null))?.status).toBe('lobby');
    expect((await dispatch(t.deps, code, { type: 'setCountdown', seconds: 15 }, { hostKey })).ok).toBe(true);
    expect(await dispatch(t.deps, code, { type: 'setCountdown', seconds: 15 }, { hostKey: 'mala' })).toEqual({ ok: false, error: 'forbidden' });
    expect(await dispatch(t.deps, code, { type: 'setCountdown', seconds: 15 }, {})).toEqual({ ok: false, error: 'forbidden' });
  });

  it('fiesta inexistente → not_found', async () => {
    expect(await getView(t.deps, 'ZZZZ', null)).toBeNull();
    expect(await dispatch(t.deps, 'ZZZZ', { type: 'join', name: 'x' }, { deviceId: 'd' })).toEqual({ ok: false, error: 'not_found' });
  });

  it('no pierde escrituras concurrentes (reintenta por versión)', async () => {
    const { code, ids } = await partyWith(t.deps, ['A', 'B']);
    t.stores.failNextSaves(1);
    await Promise.all([
      addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 }),
      addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[1], link: `https://youtu.be/${V2}` }),
    ]);
    const view = (await getView(t.deps, code, 'd1'))!;
    expect(view.participants.map((p) => p.queue.map((q) => q.videoId))).toEqual([[V1], [V2]]);
  });

  it('agregar por link llena el catálogo y cuenta popularidad', async () => {
    const { code, ids } = await partyWith(t.deps, ['A', 'B']);
    const r = await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], link: `Mira https://www.youtube.com/watch?v=${V1}&t=3` });
    expect(r.ok).toBe(true);
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[1], videoId: V1 });
    expect(await searchCatalog(t.deps, 'bikina')).toMatchObject([{ videoId: V1, title: 'La Bikina (Karaoke)', timesPicked: 2 }]);
  });

  it('link basura → bad_link; video no insertable → error y no queda', async () => {
    const { code, ids } = await partyWith(t.deps, ['A']);
    expect(await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], link: 'hola' })).toEqual({ ok: false, error: 'bad_link' });
    expect(await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: BAD })).toEqual({ ok: false, error: 'not_embeddable' });
    expect((await getView(t.deps, code, 'd1'))!.participants[0].queue).toEqual([]);
  });

  it('busca sin importar mayúsculas ni acentos; menos de 2 letras → vacío', async () => {
    const { code, ids } = await partyWith(t.deps, ['A']);
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 });
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V2 });
    expect((await searchCatalog(t.deps, 'BIKINA')).map((e) => e.videoId)).toEqual([V1]);
    expect((await searchCatalog(t.deps, 'canción')).map((e) => e.videoId)).toEqual([V2]);
    expect(await searchCatalog(t.deps, 'c')).toEqual([]);
  });

  it('revalida la primera canción de los próximos candidatos', async () => {
    const { code, hostKey, ids } = await partyWith(t.deps, ['A', 'B']);
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 });
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[1], videoId: V2 });
    t.videos[V2] = { ok: false, reason: 'not_found' };
    t.videos[V1] = { ok: false, reason: 'network' };
    await revalidateUpcoming(t.deps, code, hostKey);
    const view = (await getView(t.deps, code, 'd1'))!;
    expect(view.participants[0].queue[0].invalid).toBeFalsy();
    expect(view.participants[1].queue[0].invalid).toBe(true);
    expect(await searchCatalog(t.deps, 'cancion')).toEqual([]);
  });

  it('revalidar requiere la llave del anfitrión', async () => {
    const { code, ids } = await partyWith(t.deps, ['A']);
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 });
    t.videos[V1] = { ok: false, reason: 'not_found' };
    await revalidateUpcoming(t.deps, code, 'mala');
    expect((await getView(t.deps, code, 'd1'))!.participants[0].queue[0].invalid).toBeFalsy();
  });

  it('videoFailed marca el video como inválido en el catálogo', async () => {
    const { code, hostKey, ids } = await partyWith(t.deps, ['A']);
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 });
    await dispatch(t.deps, code, { type: 'start' }, { hostKey });
    const turnId = (await getView(t.deps, code, null))!.turn!.id;
    await dispatch(t.deps, code, { type: 'beginCountdown', turnId }, { hostKey });
    await dispatch(t.deps, code, { type: 'videoFailed', turnId }, { hostKey });
    expect(await searchCatalog(t.deps, 'bikina')).toEqual([]);
  });

  it('notifica una vez por cambio exitoso y nunca en error', async () => {
    const { code } = await createParty(t.deps);
    t.notified.length = 0;
    await dispatch(t.deps, code, { type: 'join', name: 'A' }, { deviceId: 'd1' });
    await dispatch(t.deps, code, { type: 'join', name: '' }, { deviceId: 'd1' });
    expect(t.notified).toEqual([code]);
  });

  it('react sends one reaction broadcast with the new items (and no plain "changed")', async () => {
    const { code, hostKey, ids } = await partyWith(t.deps, ['Ana', 'Beto'], 'd1');
    await dispatch(t.deps, code, { type: 'join', name: 'Caro' }, { deviceId: 'd2' });
    await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1 });
    for (const type of ['start', 'beginCountdown', 'startSong'] as const) {
      const v = (await getView(t.deps, code, null))!;
      await dispatch(t.deps, code, type === 'start' ? { type } : { type, turnId: v.turn!.id }, { hostKey });
    }
    const turnId = (await getView(t.deps, code, null))!.turn!.id;
    t.events.length = 0;
    t.notified.length = 0;
    const r = await dispatch(t.deps, code, { type: 'react', turnId, emojis: ['👏', '🔥'] }, { deviceId: 'd2' });
    expect(r.ok).toBe(true);
    expect(t.notified).toEqual([code]);
    expect(t.events).toEqual([{ name: 'reaction', payload: { reactions: [expect.objectContaining({ emoji: '👏' }), expect.objectContaining({ emoji: '🔥' })] } }]);
  });

  it('addSong keeps the dedication', async () => {
    const { code, ids } = await partyWith(t.deps, ['Ana']);
    const r = await addSong(t.deps, code, { deviceId: 'd1' }, { participantId: ids[0], videoId: V1, dedication: 'Para mi mamá' });
    expect(r.ok && r.state.participants[0].queue[0].dedication).toBe('Para mi mamá');
  });
});
