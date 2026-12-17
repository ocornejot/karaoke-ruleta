'use client';

import { useEffect, useRef, useState } from 'react';
import { playSfx } from '@/lib/sound/sfx';
import type { PartyView } from '@/lib/party/view';

const SHOW_MS = 3800;
const COLORS = ['#ff3d8b', '#ffb627', '#3de0ff', '#9b5cff', '#3dff9e'];
const PIECES = 70;

interface Burst {
  id: number;
  names: string[];
  /** mientras alguien canta no hay vítores ni confeti: solo un aviso discreto */
  quiet: boolean;
}

/**
 * Cada vez que alguien se une: vítores + confeti + "¡Llegó Ana! 🎉".
 * Mientras alguien canta solo sale el aviso, sin sonido ni confeti, para no estorbar.
 */
export function JoinCheer({ view, getAudio, unlocked }: { view: PartyView; getAudio: () => AudioContext | null; unlocked: boolean }) {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(view.participants.map((p) => p.id));
  const [bursts, setBursts] = useState<Burst[]>([]);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const fresh = view.participants.filter((p) => !seen.current!.has(p.id));
    if (fresh.length === 0) return;
    for (const p of fresh) seen.current!.add(p.id);
    const quiet = view.status === 'singing';
    const burst: Burst = { id: Date.now() + Math.random(), names: fresh.map((p) => p.name), quiet };
    const ctx = getAudio();
    // Vítores siempre que nadie esté cantando (lobby incluido), si la tele ya tiene sonido.
    if (!quiet && ctx && (unlocked || ctx.state === 'running')) void playSfx(ctx, 'anuncio', 0.7);
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.current.delete(t);
        fn();
      }, ms);
      timers.current.add(t);
    };
    later(() => setBursts((cur) => [...cur, burst].slice(-2)), 0);
    later(() => setBursts((cur) => cur.filter((b) => b.id !== burst.id)), SHOW_MS);
  }, [view.participants, view.status, getAudio, unlocked]);

  if (bursts.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-live="polite">
      {bursts.map((b) =>
        b.quiet ? (
          <p key={b.id} className="pop-in absolute bottom-24 left-4 rounded-2xl bg-black/60 px-4 py-2 text-xl text-ink/90 opacity-90 backdrop-blur">
            👋 Se unió <b className="text-cyan">{b.names.join(', ')}</b>
          </p>
        ) : (
          <div key={b.id}>
            {Array.from({ length: PIECES }, (_, i) => {
              const r = (k: number) => {
                const x = Math.sin((b.id + i * 97 + k * 31) * 12.9898) * 43758.5453;
                return x - Math.floor(x);
              };
              const w = 8 + r(1) * 10;
              return (
                <span
                  key={i}
                  className="confetti absolute top-0 rounded-sm"
                  style={{
                    left: `${r(2) * 100}%`,
                    width: w,
                    height: w * 0.45,
                    background: COLORS[i % COLORS.length],
                    animationDelay: `${r(3) * 0.6}s`,
                    animationDuration: `${2.2 + r(4) * 1.4}s`,
                  }}
                />
              );
            })}
            <div className="absolute inset-x-0 top-[38%] flex justify-center">
              <p className="pop-in rounded-[2rem] bg-black/70 px-10 py-5 text-center font-display text-[clamp(2.2rem,5vw,4.5rem)] font-extrabold backdrop-blur">
                🎉 ¡Llegó <span className="text-pink">{b.names.join(' y ')}</span>!
              </p>
            </div>
          </div>
        ),
      )}
    </div>
  );
}
