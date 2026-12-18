import type { SupabaseClient } from '@supabase/supabase-js';
import type { PartyEvent } from './service';

export const partyChannel = (code: string) => `party:${code}`;

/** Lo más que esperamos al aviso: si Supabase no contesta, la acción ya quedó guardada y seguimos. */
const NOTIFY_MS = 4000;

/** Espera `p`, pero nunca más de `ms`. */
function upTo(p: Promise<unknown>, ms: number, what: string): Promise<void> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    t = setTimeout(() => {
      console.warn(`${what}: Supabase no contestó en ${ms} ms`);
      resolve();
    }, ms);
  });
  return Promise.race([p.then(() => undefined), timeout]).finally(() => clearTimeout(t));
}

/** Avisa a pantallas y celulares que la fiesta cambió (ellos vuelven a pedir la vista). */
export function createNotifier(db: SupabaseClient, timeoutMs = NOTIFY_MS) {
  return async (code: string, event?: PartyEvent) => {
    const channel = db.channel(partyChannel(code));
    const send = (async () => {
      const res = await channel.httpSend(event?.name ?? 'changed', event?.payload ?? {});
      if (!res.success) console.warn('broadcast falló', res.error);
    })().catch((e) => console.warn('broadcast falló', e));
    await upTo(send, timeoutMs, 'broadcast');
    // Cerrar el canal no debe hacer esperar a nadie.
    await upTo(
      db.removeChannel(channel).catch(() => {}),
      timeoutMs,
      'cerrar canal',
    );
  };
}
