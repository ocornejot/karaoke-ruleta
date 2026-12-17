'use client';

import { Dance } from './Dance';
import { useEffect, useMemo, useState } from 'react';
import { BRAVO_MS } from '@/lib/party/director';

const CROWD = ['🙌', '👏', '🥳', '🎉', '🤩', '👏', '🙌', '😍', '🔥', '👏'];
const CONFETTI = ['#ff3d8b', '#ffb627', '#3de0ff', '#9b5cff', '#3dff9e'];

function seeded(i: number) {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function Celebration({
  name,
  reactions,
  rating,
  leader,
  top,
  dance,
}: {
  name: string;
  /** en "Así va la noche" suena la música y la pantalla baila */
  dance?: boolean;
  reactions: number;
  /** se muestra después del "¡Bravo!" (los últimos ~5 s) */
  top?: React.ReactNode;
  rating: { avg: number; count: number } | null;
  leader: { name: string; reactions: number } | null;
}) {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowTop(true), BRAVO_MS);
    return () => clearTimeout(t);
  }, []);
  const crowd = useMemo(() => Array.from({ length: 24 }, (_, i) => ({ e: CROWD[i % CROWD.length], d: seeded(i) * 0.6 })), []);
  const confetti = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: seeded(i + 100) * 100,
        delay: seeded(i + 200) * 1.5,
        dur: 2.5 + seeded(i + 300) * 2,
        color: CONFETTI[i % CONFETTI.length],
        w: 8 + seeded(i + 400) * 10,
      })),
    [],
  );

  if (showTop && top) {
    return (
      <div className="fade-in-slow flex flex-1 flex-col items-center justify-center gap-6 p-10">
        {dance && <Dance />}
        <p className="beat font-display text-6xl font-extrabold">
          <span className="beat-tilt">🏆</span> Así va la noche
        </p>
        <div className="w-full max-w-4xl text-2xl">{top}</div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden">
      {confetti.map((c, i) => (
        <span
          key={i}
          className="confetti absolute top-0 rounded-sm"
          style={{ left: `${c.left}%`, width: c.w, height: c.w * 0.45, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }}
        />
      ))}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8">
        <p className="pop-in text-center font-display text-[clamp(3rem,9vw,9rem)] font-black leading-none">
          ¡Bravo, <span className="text-pink">{name}</span>!
        </p>
        {rating && (
          <p className="pop-in font-display text-[clamp(2rem,5vw,4.5rem)] font-extrabold text-amber">
            ★ {rating.avg.toFixed(1)} <span className="text-[0.55em] font-semibold text-muted">· {rating.count} {rating.count === 1 ? 'voto' : 'votos'}</span>
          </p>
        )}
        {reactions > 0 && (
          <p className="pop-in font-display text-[clamp(1.8rem,4vw,3.5rem)] font-extrabold text-cyan">
            🔥 {reactions} {reactions === 1 ? 'reacción' : 'reacciones'}
          </p>
        )}
        {leader && (
          <p className="text-2xl text-muted">
            🔥 Lo más aplaudido de la noche: <b className="text-ink">{leader.name}</b> · {leader.reactions} {leader.reactions === 1 ? 'reacción' : 'reacciones'}
          </p>
        )}
      </div>
      <div className="grid w-full grid-cols-12 gap-2 px-6 pb-6 text-[clamp(2rem,5vw,4.5rem)]">
        {crowd.map((c, i) => (
          <span key={i} className="cheer text-center" style={{ animationDelay: `${c.d}s` }}>
            {c.e}
          </span>
        ))}
      </div>
    </div>
  );
}
