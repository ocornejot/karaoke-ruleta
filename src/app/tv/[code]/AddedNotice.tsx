'use client';

import { useEffect, useRef, useState } from 'react';
import type { SongAdded } from '@/lib/party/types';

const SHOW_MS = 4500;

/** Aviso chiquito y discreto: "🎵 Claudia apartó «Hermoso Cariño»". */
export function AddedNotice({ adds }: { adds: SongAdded[] }) {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(adds.map((a) => a.id));
  const [shown, setShown] = useState<SongAdded[]>([]);

  useEffect(() => {
    const fresh = adds.filter((a) => !seen.current!.has(a.id));
    if (fresh.length === 0) return;
    for (const a of fresh) seen.current!.add(a.id);
    const t0 = setTimeout(() => setShown((cur) => [...cur, ...fresh].slice(-3)), 0);
    const ids = new Set(fresh.map((a) => a.id));
    const t1 = setTimeout(() => setShown((cur) => cur.filter((a) => !ids.has(a.id))), SHOW_MS);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
    };
  }, [adds]);

  if (shown.length === 0) return null;
  return (
    <div className="pointer-events-none absolute right-4 top-44 z-30 flex w-[min(28vw,420px)] flex-col items-end gap-2" aria-live="polite">
      {shown.map((a) => (
        <p key={a.id} className="pop-in max-w-full truncate rounded-2xl bg-black/60 px-4 py-2 text-lg text-ink/90 backdrop-blur">
          🎵 <b className="text-cyan">{a.name}</b> apartó «{a.title}»
        </p>
      ))}
    </div>
  );
}
