import type { SupabaseClient } from '@supabase/supabase-js';
import type { PartyState } from '../party/types';
import { catalogSearchText, type CatalogEntry, type CatalogStore, type SessionStore } from './store';

export function createSupabaseStores(db: SupabaseClient): { sessions: SessionStore; catalog: CatalogStore } {
  const sessions: SessionStore = {
    async create(code, hostKeyHash, state) {
      const { error } = await db.from('sessions').insert({ code, host_key_hash: hostKeyHash, state });
      if (!error) return true;
      if (error.code === '23505') return false;
      throw error;
    },
    async load(code) {
      const { data, error } = await db
        .from('sessions')
        .select('state, version, host_key_hash')
        .eq('code', code)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { state: data.state as PartyState, version: data.version, hostKeyHash: data.host_key_hash };
    },
    async save(code, state, expectedVersion) {
      const { data, error } = await db
        .from('sessions')
        .update({ state, version: expectedVersion + 1, updated_at: new Date().toISOString() })
        .eq('code', code)
        .eq('version', expectedVersion)
        .select('code');
      if (error) throw error;
      return (data?.length ?? 0) === 1;
    },
  };

  const catalog: CatalogStore = {
    async search(q, limit) {
      const escaped = q.replace(/[\\%_]/g, (c) => `\\${c}`);
      const { data, error } = await db
        .from('catalog')
        .select('video_id, title, channel, thumbnail, times_picked, valid')
        .eq('valid', true)
        .ilike('search_text', `%${escaped}%`)
        .order('times_picked', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map(
        (r): CatalogEntry => ({
          videoId: r.video_id,
          title: r.title,
          channel: r.channel,
          thumbnail: r.thumbnail,
          timesPicked: r.times_picked,
          valid: r.valid,
        }),
      );
    },
    async upsert(entry) {
      const { error } = await db.from('catalog').upsert(
        {
          video_id: entry.videoId,
          title: entry.title,
          channel: entry.channel,
          thumbnail: entry.thumbnail,
          search_text: catalogSearchText(entry.title, entry.channel),
          valid: true,
          checked_at: new Date().toISOString(),
        },
        { onConflict: 'video_id' },
      );
      if (error) throw error;
    },
    async recordPick(videoId) {
      const { error } = await db.rpc('catalog_record_pick', { vid: videoId });
      if (error) throw error;
    },
    async markInvalid(videoIds) {
      if (videoIds.length === 0) return;
      const { error } = await db.from('catalog').update({ valid: false }).in('video_id', videoIds);
      if (error) throw error;
    },
  };

  return { sessions, catalog };
}
