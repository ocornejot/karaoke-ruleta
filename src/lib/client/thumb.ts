/** Miniatura pública de YouTube (no gasta cuota ni llave). */
export function thumb(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`;
}
