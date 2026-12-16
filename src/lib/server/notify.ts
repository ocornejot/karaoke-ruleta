import type { SupabaseClient } from '@supabase/supabase-js';
import type { PartyEvent } from './service';

export const partyChannel = (code: string) => `party:${code}`;

/** Avisa a pantallas y celulares que la fiesta cambió (ellos vuelven a pedir la vista). */
export function createNotifier(db: SupabaseClient) {
  return async (code: string, event?: PartyEvent) => {
    const channel = db.channel(partyChannel(code));
    try {
      const res = await channel.httpSend(event?.name ?? 'changed', event?.payload ?? {});
      if (!res.success) console.warn('broadcast falló', res.error);
    } catch (e) {
      console.warn('broadcast falló', e);
    } finally {
      await db.removeChannel(channel);
    }
  };
}
