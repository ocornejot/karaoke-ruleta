'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reaction } from '@/lib/party/types';

const MAX_ALIVE = 30;
const LIFE_MS = 3300;

interface Floating {
  id: string;
  emoji: string;
  left: number;
}

/** Un emoji en las orillas (izquierda o derecha), nunca en el centro donde va la letra. */
function edgeX(): number {
  const inStrip = 2 + Math.random() * 10;
  return Math.random() < 0.5 ? inStrip : 100 - inStrip;
}

/**
 * Hace flotar las reacciones del público. Las recibe por tiempo real (subscribe)
 * y también desde la vista (`recent`), sin repetir ids.
 */
export function FloatingReactions({ recent, subscribe }: { recent: Reaction[]; subscribe: (fn: (r: Reaction[]) => void) => () => void }) {
  const [items, setItems] = useState<Floating[]>([]);
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(recent.map((r) => r.id));

  const spawn = useCallback((reactions: Reaction[]) => {
    const fresh = reactions.filter((r) => !seen.current!.has(r.id));
    if (fresh.length === 0) return;
    for (const r of fresh) seen.current!.add(r.id);
    setItems((cur) => [...cur, ...fresh.map((r) => ({ id: r.id, emoji: r.emoji, left: edgeX() }))].slice(-MAX_ALIVE));
    const ids = new Set(fresh.map((r) => r.id));
    setTimeout(() => setItems((cur) => cur.filter((i) => !ids.has(i.id))), LIFE_MS);
  }, []);

  useEffect(() => subscribe(spawn), [subscribe, spawn]);
  useEffect(() => {
    const t = setTimeout(() => spawn(recent), 0);
    return () => clearTimeout(t);
  }, [recent, spawn]);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {items.map((i) => (
        <span key={i.id} className="float-up absolute bottom-0 text-6xl" style={{ left: `${i.left}%`, transform: 'translateX(-50%)' }}>
          {i.emoji}
        </span>
      ))}
    </div>
  );
}
