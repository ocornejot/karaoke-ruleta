'use client';

import { useEffect, useRef, useState } from 'react';
import type { SongAdded } from '@/lib/party/types';

/**
 * Las canciones que se apartan mientras la pantalla está abierta, cada una visible `showMs`.
 * Las que ya estaban al abrir no se muestran. `skip` deja fuera algunas (p. ej. las de este cel).
 */
export function useFreshAdds(adds: SongAdded[], showMs: number, skip?: (a: SongAdded) => boolean, max = 3): SongAdded[] {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(adds.map((a) => a.id));
  const [shown, setShown] = useState<SongAdded[]>([]);
  const skipRef = useRef(skip);
  useEffect(() => {
    skipRef.current = skip;
  });

  // Los temporizadores viven aparte: cada actualización de la fiesta trae un arreglo nuevo
  // y no debe cancelar el que esconde un aviso ya mostrado.
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const unseen = adds.filter((a) => !seen.current!.has(a.id));
    if (unseen.length === 0) return;
    for (const a of unseen) seen.current!.add(a.id);
    const fresh = unseen.filter((a) => !skipRef.current?.(a));
    if (fresh.length === 0) return;
    const ids = new Set(fresh.map((a) => a.id));
    later(timers.current, () => setShown((cur) => [...cur, ...fresh].slice(-max)), 0);
    later(timers.current, () => setShown((cur) => cur.filter((a) => !ids.has(a.id))), showMs);
  }, [adds, showMs, max]);

  return shown;
}

function later(timers: Set<ReturnType<typeof setTimeout>>, fn: () => void, ms: number): void {
  const t = setTimeout(() => {
    timers.delete(t);
    fn();
  }, ms);
  timers.add(t);
}
