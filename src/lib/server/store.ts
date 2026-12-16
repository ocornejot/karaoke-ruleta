import type { PartyState, Result } from '../party/types';

export interface StoredSession {
  state: PartyState;
  version: number;
  hostKeyHash: string;
}

export interface SessionStore {
  /** false si el código ya existe */
  create(code: string, hostKeyHash: string, state: PartyState): Promise<boolean>;
  load(code: string): Promise<StoredSession | null>;
  /** false si la versión cambió desde que se leyó */
  save(code: string, state: PartyState, expectedVersion: number): Promise<boolean>;
}

export interface CatalogEntry {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  timesPicked: number;
  valid: boolean;
}

export interface CatalogStore {
  /** solo válidos, ordenados por popularidad */
  search(normalizedQuery: string, limit: number): Promise<CatalogEntry[]>;
  /** inserta o actualiza; deja valid = true */
  upsert(entry: Omit<CatalogEntry, 'timesPicked' | 'valid'>): Promise<void>;
  recordPick(videoId: string): Promise<void>;
  markInvalid(videoIds: string[]): Promise<void>;
}

/** minúsculas, sin acentos, espacios colapsados */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function catalogSearchText(title: string, channel: string): string {
  return normalize(`${title} ${channel}`);
}

/** Lee, aplica y guarda con control de versión; reintenta si otro escribió en medio. */
export async function mutateSession(
  store: SessionStore,
  code: string,
  fn: (s: StoredSession) => Result,
  maxRetries = 5,
): Promise<Result> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const stored = await store.load(code);
    if (!stored) return { ok: false, error: 'not_found' };
    const result = fn(stored);
    if (!result.ok) return result;
    if (await store.save(code, result.state, stored.version)) return result;
  }
  return { ok: false, error: 'stale' };
}
