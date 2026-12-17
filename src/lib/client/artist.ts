const FILLER = /\b(versi[oó]n|karaoke|pista|con|letra|lyrics|instrumental|cover|hd|oficial|official)\b/gi;

/** Quita paréntesis y palabras de relleno de un pedazo de título de karaoke. */
function clean(text: string): string {
  return text
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/\b(versi[oó]n\s+)?karaoke\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isFiller(text: string): boolean {
  return text.replace(FILLER, '').trim() === '';
}

/**
 * "Hermoso Cariño - Vicente Fernandez (Karaoke)" → ["Hermoso Cariño", "Vicente Fernandez"].
 * No sabe cuál es el artista: eso lo decide el servidor (MusicBrainz) o la persona.
 */
export function titleParts(title: string): string[] {
  return title
    .split(/\s[-–—|]\s/)
    .map(clean)
    .filter((p) => p && !isFiller(p))
    .slice(0, 2);
}
