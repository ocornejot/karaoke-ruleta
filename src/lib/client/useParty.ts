'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reaction } from '../party/types';
import type { PartyView } from '../party/view';
import { api } from './api';
import { getBrowserClient } from './supabaseBrowser';

const POLL_MS = 5000;
/** Vista de la fiesta siempre fresca: tiempo real + sondeo + al volver a la pestaña. */
export function useParty(code: string, deviceId: string | null, onReaction?: (r: Reaction[]) => void) {
  const reactionRef = useRef(onReaction);
  useEffect(() => {
    reactionRef.current = onReaction;
  }, [onReaction]);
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
    const channel = db
      ?.channel(`party:${code}`)
      .on('broadcast', { event: 'changed' }, () => refresh())
      .on('broadcast', { event: 'reaction' }, (msg) => reactionRef.current?.((msg.payload?.reactions as Reaction[]) ?? []))
      .subscribe();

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
