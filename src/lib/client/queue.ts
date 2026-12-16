/** Mueve el elemento `index` una posición arriba (-1) o abajo (+1). */
export function moveId(ids: string[], index: number, delta: -1 | 1): string[] {
  const next = [...ids];
  const j = index + delta;
  if (j < 0 || j >= next.length) return next;
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}
