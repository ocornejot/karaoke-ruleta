import { titleParts } from '@/lib/client/artist';

export type ArtistAnswer = { artist: string } | { choices: string[] };

type ItunesSong = { artistName?: string };

function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** De los resultados de iTunes, ¿cuál de las dos partes del título es el artista? */
export function pickArtist(parts: string[], songs: ItunesSong[]): string | null {
  const wanted = parts.map(norm).filter(Boolean);
  for (const r of songs) {
    const name = r.artistName;
    if (!name) continue;
    const n = norm(name);
    if (wanted.some((w) => w === n || w.includes(n) || n.includes(w))) return name;
  }
  return null;
}

/**
 * Busca el artista de un título de karaoke en la búsqueda pública de iTunes (gratis, sin llave).
 * Busca las dos partes juntas: así no importa el orden. Guarda en caché y espacia las consultas.
 */
export function createArtistLookup(fetchFn: (url: string, init?: RequestInit) => Promise<Response> = fetch, gapMs = 300) {
  const cache = new Map<string, ArtistAnswer>();
  let queue: Promise<unknown> = Promise.resolve();

  async function ask(a: string, b: string): Promise<string | null> {
    const url = `https://itunes.apple.com/search?${new URLSearchParams({ term: `${a} ${b}`, entity: 'song', limit: '5', country: 'mx' })}`;
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) return null;
      const data = (await res.json()) as { results?: ItunesSong[] };
      return pickArtist([a, b], data.results ?? []);
    } catch {
      return null;
    }
  }

  return async function lookup(title: string): Promise<ArtistAnswer> {
    const parts = titleParts(title);
    if (parts.length < 2) return { artist: parts[0] ?? '' };
    const key = norm(parts.join('|'));
    const hit = cache.get(key);
    if (hit) return hit;

    const run = queue.then(() => ask(parts[0], parts[1]));
    queue = run.then(() => new Promise((r) => setTimeout(r, gapMs)));
    const artist = await run;
    const answer: ArtistAnswer = artist ? { artist } : { choices: parts };
    if (artist) cache.set(key, answer);
    return answer;
  };
}
