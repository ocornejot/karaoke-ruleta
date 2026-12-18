import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createNotifier } from './notify';

const never = () => new Promise<never>(() => {});

/** Un Supabase de mentira: cada parte puede contestar o quedarse colgada. */
function fakeDb(opts: { send?: () => Promise<unknown>; remove?: () => Promise<unknown> }) {
  const sent: string[] = [];
  const db = {
    channel: () => ({
      httpSend: async (name: string) => {
        sent.push(name);
        return (opts.send ?? (async () => ({ success: true })))();
      },
    }),
    removeChannel: opts.remove ?? (async () => 'ok'),
  } as unknown as SupabaseClient;
  return { db, sent };
}

describe('aviso de cambios (realtime)', () => {
  it('sends the event', async () => {
    const { db, sent } = fakeDb({});
    await createNotifier(db, 50)('ABCD');
    expect(sent).toEqual(['changed']);
  });

  it('never hangs the request when Supabase does not answer the send', async () => {
    const { db } = fakeDb({ send: never });
    const t0 = Date.now();
    await createNotifier(db, 50)('ABCD');
    expect(Date.now() - t0).toBeLessThan(1000);
  });

  it('never hangs the request when closing the channel does not answer', async () => {
    const { db } = fakeDb({ remove: never });
    const t0 = Date.now();
    await createNotifier(db, 50)('ABCD');
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});
