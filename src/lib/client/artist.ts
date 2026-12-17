/** Quita palabras de relleno de los títulos de karaoke. */
function clean(text: string): string {
  return text
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/\b(versi[oó]n\s+)?karaoke\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Vicente Fernandez - Hermoso Cariño (Versión Karaoke)" → "Vicente Fernandez". */
export function artistFromTitle(title: string): string {
  const parts = title.split(/\s[-–—|]\s/);
  return clean(parts.length > 1 ? parts[0] : title);
}
