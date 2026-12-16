const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const PATH_PREFIXES = ['shorts', 'embed', 'live'];

/** Extrae el ID de video de un link de YouTube (o de un texto que lo contenga). */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID_RE.test(text)) return text;

  const match = text.match(/https?:\/\/\S+/);
  if (!match) return null;

  let url: URL;
  try {
    url = new URL(match[0]);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1] ?? null;
  } else if (HOSTS.has(host)) {
    if (url.pathname === '/watch') {
      candidate = url.searchParams.get('v');
    } else {
      const [, prefix, id] = url.pathname.split('/');
      if (PATH_PREFIXES.includes(prefix)) candidate = id ?? null;
    }
  }

  return candidate && ID_RE.test(candidate) ? candidate : null;
}
