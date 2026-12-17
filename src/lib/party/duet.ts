import type { Turn } from './types';

/** "Ana" o, si es dueto, "Ana y Beto". */
export function singers(t: Pick<Turn, 'singerName' | 'song'>): string {
  return t.song?.partnerName ? `${t.singerName} y ${t.song.partnerName}` : t.singerName;
}
