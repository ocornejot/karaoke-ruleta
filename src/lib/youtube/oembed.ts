export type VideoCheck =
  | { ok: true; videoId: string; title: string; channel: string; thumbnail: string }
  | { ok: false; reason: 'not_embeddable' | 'not_found' | 'network' };

export function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

/** Revisa con oEmbed (sin clave) que el video exista y se pueda insertar. */
export async function checkVideo(videoId: string, fetchImpl: typeof fetch = fetch): Promise<VideoCheck> {
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  let res: Response;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
  } catch {
    return { ok: false, reason: 'network' };
  }

  if (res.status === 401 || res.status === 403) return { ok: false, reason: 'not_embeddable' };
  if (res.status === 400 || res.status === 404) return { ok: false, reason: 'not_found' };
  if (!res.ok) return { ok: false, reason: 'network' };

  try {
    const data = (await res.json()) as { title?: string; author_name?: string };
    return {
      ok: true,
      videoId,
      title: data.title ?? 'Sin título',
      channel: data.author_name ?? '',
      thumbnail: thumbnailUrl(videoId),
    };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
