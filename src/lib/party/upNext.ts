import { firstValidSongIndex } from './roulette';
import type { Participant } from './types';

type Person = Pick<Participant, 'id' | 'name' | 'queue'>;

export interface UpNextItem {
  participantId: string;
  name: string;
  title: string;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Quiénes podrían seguir y con qué canción, revuelto para no adelantar a la ruleta.
 * La misma semilla da el mismo orden, así la lista no "baila" en cada refresco.
 */
export function upNext(state: { participants: Person[]; sungThisRound: string[] }, seed: string, exclude?: string): UpNextItem[] {
  const withSong = state.participants.filter((p) => p.id !== exclude && firstValidSongIndex(p) >= 0);
  const notYet = withSong.filter((p) => !state.sungThisRound.includes(p.id));
  const pool = notYet.length > 0 ? notYet : withSong;
  const items = pool.map((p) => ({ participantId: p.id, name: p.name, title: p.queue[firstValidSongIndex(p)].title }));

  const rand = mulberry32(hash(seed));
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
