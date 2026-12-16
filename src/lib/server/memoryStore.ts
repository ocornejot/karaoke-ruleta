// Almacenamiento en memoria para pruebas y desarrollo sin Supabase.
import type { PartyState } from '../party/types';
import { catalogSearchText, type CatalogEntry, type CatalogStore, type SessionStore, type StoredSession } from './store';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export function createMemoryStores() {
  const sessions = new Map<string, StoredSession>();
  const catalog = new Map<string, CatalogEntry & { searchText: string }>();
  let failSaves = 0;

  const sessionStore: SessionStore = {
    async create(code, hostKeyHash, state) {
      await tick();
      if (sessions.has(code)) return false;
      sessions.set(code, { state: structuredClone(state), version: 0, hostKeyHash });
      return true;
    },
    async load(code) {
      await tick();
      const s = sessions.get(code);
      return s ? structuredClone(s) : null;
    },
    async save(code, state: PartyState, expectedVersion) {
      await tick();
      const s = sessions.get(code);
      if (!s) return false;
      if (failSaves > 0) {
        failSaves--;
        return false;
      }
      if (s.version !== expectedVersion) return false;
      sessions.set(code, { ...s, state: structuredClone(state), version: s.version + 1 });
      return true;
    },
  };

  const catalogStore: CatalogStore = {
    async search(q, limit) {
      return [...catalog.values()]
        .filter((e) => e.valid && e.searchText.includes(q))
        .sort((a, b) => b.timesPicked - a.timesPicked)
        .slice(0, limit)
        .map((e) => ({ videoId: e.videoId, title: e.title, channel: e.channel, thumbnail: e.thumbnail, timesPicked: e.timesPicked, valid: e.valid }));
    },
    async upsert(entry) {
      const prev = catalog.get(entry.videoId);
      catalog.set(entry.videoId, {
        ...entry,
        timesPicked: prev?.timesPicked ?? 0,
        valid: true,
        searchText: catalogSearchText(entry.title, entry.channel),
      });
    },
    async recordPick(videoId) {
      const e = catalog.get(videoId);
      if (e) e.timesPicked++;
    },
    async markInvalid(ids) {
      for (const id of ids) {
        const e = catalog.get(id);
        if (e) e.valid = false;
      }
    },
  };

  return {
    sessions: sessionStore,
    catalog: catalogStore,
    failNextSaves(n: number) {
      failSaves = n;
    },
  };
}
