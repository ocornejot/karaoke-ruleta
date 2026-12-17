'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reaction } from '@/lib/party/types';

const MAX_ALIVE = 40;
const SPREAD_MS = 2200;

interface Floating {
  id: string;
  emoji: string;
  /** % horizontal: siempre en las orillas, nunca en el centro (ahí va la letra) */
  left: number;
  /** vh desde abajo donde arranca */
  bottom: number;
  sizeRem: number;
  swayPx: number;
  durMs: number;
  delayMs: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function makeFloating(r: Reaction, i: number, total: number): Floating {
  const inStrip = rand(2, 15);
  // Si llegan muchas juntas, se reparten en el tiempo en lugar de salir en fila.
  const slot = total > 1 ? (i / total) * SPREAD_MS : 0;
  return {
    id: r.id,
    emoji: r.emoji,
    left: Math.random() < 0.5 ? inStrip : 100 - inStrip,
    bottom: rand(-6, 30),
    sizeRem: rand(5, 7.5),
    swayPx: rand(14, 40) * (Math.random() < 0.5 ? -1 : 1),
    durMs: rand(3400, 4600),
    delayMs: slot + rand(0, 250),
  };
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
    const made = fresh.map((r, i) => makeFloating(r, i, fresh.length));
    setItems((cur) => [...cur, ...made].slice(-MAX_ALIVE));
    for (const f of made) setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== f.id)), f.delayMs + f.durMs + 100);
  }, []);

  useEffect(() => subscribe(spawn), [subscribe, spawn]);
  useEffect(() => {
    const t = setTimeout(() => spawn(recent), 0);
    return () => clearTimeout(t);
  }, [recent, spawn]);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {items.map((f) => (
        <span
          key={f.id}
          className="float-sway absolute leading-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
          style={
            {
              left: `${f.left}%`,
              bottom: `${f.bottom}vh`,
              fontSize: `${f.sizeRem}rem`,
              animationDuration: `${f.durMs}ms`,
              animationDelay: `${f.delayMs}ms`,
              '--sway': `${f.swayPx}px`,
              '--alpha': 0.68,
            } as React.CSSProperties
          }
        >
          {f.emoji}
        </span>
      ))}
    </div>
  );
}
