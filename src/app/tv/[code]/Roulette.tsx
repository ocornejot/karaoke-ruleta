'use client';

import { useEffect, useState } from 'react';
import { SPIN_MS } from '@/lib/party/director';
import type { PartyView } from '@/lib/party/view';
import { UpNext } from './UpNext';

const COLORS = ['#ff3d8b', '#ffb627', '#3de0ff', '#9b5cff', '#3dff9e', '#ff7a3d'];

export function wheelRotation(n: number, chosen: number, turns = 6): number {
  const slice = 360 / n;
  return turns * 360 - (chosen + 0.5) * slice;
}

export function Roulette({ view }: { view: PartyView }) {
  const turn = view.turn!;
  const names = turn.candidates.map((id) => view.participants.find((p) => p.id === id)?.name ?? '¿?');
  const chosen = Math.max(0, turn.candidates.indexOf(turn.participantId));
  const [rotation, setRotation] = useState(0);
  const [landed, setLanded] = useState(false);
  const n = names.length;
  const slice = 360 / n;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setRotation(wheelRotation(n, chosen)));
    const t = setTimeout(() => setLanded(true), SPIN_MS - 1200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [n, chosen, turn.id]);

  const gradient = names.map((_, i) => `${COLORS[i % COLORS.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(', ');
  const singer = names[chosen];

  return (
    <div className="flex flex-1 items-center justify-center gap-16 p-10">
      <div className="relative">
        <div className="absolute -top-6 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[22px] border-t-[40px] border-x-transparent border-t-ink drop-shadow-lg" />
        <div
          className="relative h-[min(70vh,620px)] w-[min(70vh,620px)] rounded-full border-[10px] border-white/90 shadow-[0_0_80px_-10px_var(--pink)]"
          style={{
            background: `conic-gradient(${gradient})`,
            transform: `rotate(${rotation}deg)`,
            transition: `transform ${SPIN_MS - 1200}ms cubic-bezier(0.15, 0.85, 0.2, 1)`,
          }}
        >
          {names.map((name, i) => (
            <div key={i} className="absolute inset-0 flex justify-center" style={{ transform: `rotate(${(i + 0.5) * slice}deg)` }}>
              <span className="mt-10 max-w-[38%] truncate font-display text-[clamp(1rem,2.4vw,2.2rem)] font-extrabold text-stage [writing-mode:vertical-rl]">
                {name}
              </span>
            </div>
          ))}
          <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-stage ring-8 ring-white/90" />
        </div>
      </div>
      <div className="w-[32vw] min-w-[280px]">
        {landed ? (
          <div className="pop-in">
            <p className="text-3xl uppercase tracking-widest text-muted">Sigue</p>
            <p className="font-display text-[clamp(3rem,7vw,7rem)] font-extrabold leading-none text-pink">{singer}</p>
            <p className="mt-6 text-3xl text-ink/90">{turn.song?.title ?? '¡Le toca elegir canción!'}</p>
            {turn.song?.dedication && <p className="mt-4 font-display text-4xl font-extrabold text-amber">🎁 {turn.song.dedication}</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            <p className="font-display text-5xl font-bold text-muted">Girando…</p>
            <UpNext view={view} max={6} />
          </div>
        )}
      </div>
    </div>
  );
}
