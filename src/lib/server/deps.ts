import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { checkVideo } from '../youtube/oembed';
import { createMemoryStores } from './memoryStore';
import { createNotifier } from './notify';
import type { Deps } from './service';
import { createSupabaseStores } from './supabaseStore';

const g = globalThis as unknown as { __karaokeDeps?: Deps };

/**
 * Dependencias de producción. Sin variables de Supabase usa memoria
 * (solo para desarrollo local; sin tiempo real, los clientes sondean).
 */
export function getDeps(): Deps {
  if (g.__karaokeDeps) return g.__karaokeDeps;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const base = { checkVideo, now: () => Date.now(), rng: Math.random, newId: () => crypto.randomUUID() };

  if (url && key) {
    const db = createClient(url, key, {
      auth: { persistSession: false },
      // Ninguna consulta se queda colgada: si Supabase no contesta en 10 s, falla y el cel avisa.
      global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10_000) }) },
    });
    g.__karaokeDeps = { ...createSupabaseStores(db), notify: createNotifier(db), ...base };
  } else {
    console.warn('Supabase no configurado: usando almacenamiento en memoria');
    const mem = createMemoryStores();
    g.__karaokeDeps = { sessions: mem.sessions, catalog: mem.catalog, notify: async () => {}, ...base };
  }
  return g.__karaokeDeps;
}
