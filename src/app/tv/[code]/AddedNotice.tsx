'use client';

import { useEffect, useRef, useState } from 'react';
import { thumb } from '@/lib/client/thumb';
import type { SongAdded } from '@/lib/party/types';

const SHOW_MS = 4500;

/** Aviso chiquito y discreto: "🎵 Claudia apartó «Hermoso Cariño»". */
export function AddedNotice({ adds }: { adds: SongAdded[] }) {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(adds.map((a) => a.id));
  const [shown, setShown] = useState<SongAdded[]>([]);

  // Los temporizadores viven aparte: cada actualización de la fiesta trae un arreglo nuevo
  // y no debe cancelar el que esconde un aviso ya mostrado.
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const fresh = adds.filter((a) => !seen.current!.has(a.id));
    if (fresh.length === 0) return;
    for (const a of fresh) seen.current!.add(a.id);
    const ids = new Set(fresh.map((a) => a.id));
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.current.delete(t);
        fn();
      }, ms);
      timers.current.add(t);
    };
    later(() => setShown((cur) => [...cur, ...fresh].slice(-3)), 0);
    later(() => setShown((cur) => cur.filter((a) => !ids.has(a.id))), SHOW_MS);
  }, [adds]);

  if (shown.length === 0) return null;
  return (
    <div className="pointer-events-none absolute right-4 top-20 z-30 flex w-[min(28vw,420px)] flex-col items-end gap-2" aria-live="polite">
      {shown.map((a) => (
        <div key={a.id} className="pop-in flex max-w-full items-center gap-3 rounded-2xl bg-black/60 p-2 pr-4 text-lg text-ink/90 backdrop-blur">
          {a.videoId && <img src={thumb(a.videoId)} alt="" className="h-12 w-[85px] shrink-0 rounded-lg object-cover" />}
          <p className="min-w-0">
            <span className="block truncate">
              🎵 <b className="text-cyan">{a.name}</b> apartó
            </span>
            <span className="block truncate text-base text-muted">{a.title}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
