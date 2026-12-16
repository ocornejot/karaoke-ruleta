'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PartyView } from '../party/view';
import { api } from './api';

const POLL_MS = 5000;
let browserClient: SupabaseClient | null | undefined;

function getBrowserClient(): SupabaseClient | null {
  if (browserClient !== undefined) return browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  browserClient = url && key ? createClient(url, key) : null;
  return browserClient;
}

/** Vista de la fiesta siempre fresca: tiempo real + sondeo + al volver a la pestaña. */
export function useParty(code: string, deviceId: string | null) {
  const [view, setView] = useState<PartyView | null>(null);
  const [error, setError] = useState<'not_found' | 'network' | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const mySeq = ++seq.current;
    try {
      const v = await api.view(code, deviceId);
      if (mySeq !== seq.current) return;
      if (v) {
        setView(v);
        setError(null);
      } else setError('not_found');
    } catch {
      if (mySeq === seq.current) setError('network');
    }
  }, [code, deviceId]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const poll = setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);

    const db = getBrowserClient();
    const channel = db?.channel(`party:${code}`).on('broadcast', { event: 'changed' }, () => refresh()).subscribe();

    return () => {
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      if (db && channel) db.removeChannel(channel);
    };
  }, [code, refresh]);

  return { view, error, refresh, setView };
}
