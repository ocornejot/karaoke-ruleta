import { describe, expect, it } from 'vitest';
import { checkVideo } from './oembed';

const ID = 'dQw4w9WgXcQ';

function fakeFetch(status: number, body: unknown = {}) {
  const calls: string[] = [];
  const impl = (async (url: string) => {
    calls.push(String(url));
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('checkVideo', () => {
  it('devuelve datos del video cuando oEmbed responde 200', async () => {
    const f = fakeFetch(200, { title: 'La Bikina (Karaoke)', author_name: 'KaraokeMX' });
    expect(await checkVideo(ID, f.impl)).toEqual({
      ok: true,
      videoId: ID,
      title: 'La Bikina (Karaoke)',
      channel: 'KaraokeMX',
      thumbnail: `https://i.ytimg.com/vi/${ID}/mqdefault.jpg`,
    });
  });

  it('llama a la URL de oEmbed exacta', async () => {
    const f = fakeFetch(200, { title: 't', author_name: 'a' });
    await checkVideo(ID, f.impl);
    expect(f.calls).toEqual([
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${ID}&format=json`,
    ]);
  });

  it.each([
    [401, 'not_embeddable'],
    [403, 'not_embeddable'],
    [404, 'not_found'],
    [400, 'not_found'],
    [500, 'network'],
  ])('status %i → %s', async (status, reason) => {
    expect(await checkVideo(ID, fakeFetch(status).impl)).toEqual({ ok: false, reason });
  });

  it('error de red → network', async () => {
    const impl = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await checkVideo(ID, impl)).toEqual({ ok: false, reason: 'network' });
  });
});
