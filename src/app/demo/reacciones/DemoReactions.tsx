'use client';

import { useCallback, useRef } from 'react';
import { REACTION_EMOJIS, type Reaction } from '@/lib/party/types';
import { FloatingReactions } from '@/app/tv/[code]/FloatingReactions';

const VIDEO = 'awIwPZbFlVc'; // Hermoso Cariño (karaoke): para ver si las reacciones tapan la letra

export function DemoReactions() {
  const listeners = useRef(new Set<(r: Reaction[]) => void>());
  const n = useRef(0);
  const subscribe = useCallback((fn: (r: Reaction[]) => void) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  const burst = (count: number) => {
    const list = Array.from({ length: count }, () => ({
      id: `demo-${++n.current}`,
      emoji: REACTION_EMOJIS[Math.floor(Math.random() * REACTION_EMOJIS.length)],
    }));
    listeners.current.forEach((fn) => fn(list));
  };

  const rain = () => {
    let i = 0;
    const t = setInterval(() => {
      burst(3 + Math.floor(Math.random() * 4));
      if (++i >= 6) clearInterval(t);
    }, 1000);
  };

  return (
    <main className="relative h-dvh overflow-hidden bg-black">
      <iframe
        className="absolute inset-0 h-full w-full"
        src={`https://www.youtube.com/embed/${VIDEO}?autoplay=1&mute=1&start=8&controls=1&rel=0`}
        allow="autoplay; encrypted-media"
        title="Video de prueba"
      />
      <FloatingReactions recent={[]} subscribe={subscribe} />
      <div className="absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 gap-3 rounded-2xl bg-black/70 p-3 backdrop-blur">
        <span className="self-center px-2 text-sm text-muted">Demo de reacciones:</span>
        <button className="btn-ghost" onClick={() => burst(1)}>1 reacción</button>
        <button className="btn-ghost" onClick={() => burst(10)}>10 juntas</button>
        <button className="btn-ghost" onClick={() => burst(30)}>30 juntas</button>
        <button className="btn-primary" onClick={rain}>Lluvia (6 s)</button>
      </div>
    </main>
  );
}
