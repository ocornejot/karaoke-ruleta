'use client';

import { Dance } from './Dance';
import { ScaleToFit } from './ScaleToFit';
import { FitBox } from './FitBox';
import { useEffect, useMemo, useState } from 'react';
import { BRAVO_MS } from '@/lib/party/director';
import { countUp, letters } from '@/lib/client/letters';
import { Crowd } from '@/components/stage/Crowd';
import { StageLights } from '@/components/stage/StageLights';
import { StageBackdrop } from '@/components/stage/StageBackdrop';
import type { Fan } from '@/lib/party/types';

const CONFETTI = ['#ff3d8b', '#ffb627', '#3de0ff', '#9b5cff', '#3dff9e'];
/** cuándo cae la primera letra del nombre y cada cuánto la siguiente */
const NAME_AT = 0.55;
const LETTER_GAP = 0.045;

function seeded(i: number) {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/** Cuenta de 0 a `total` empezando en `delayMs`, en `durMs`. */
function useCountUp(total: number, delayMs: number, durMs: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (total <= 0) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => setN(total), 0);
      return () => clearTimeout(t);
    }
    let raf = 0;
    const start = performance.now() + delayMs;
    const step = (now: number) => {
      setN(countUp(total, (now - start) / durMs));
      if (now - start < durMs) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [total, delayMs, durMs]);
  return n;
}

export function Celebration({
  name,
  song,
  reactions,
  fans = [],
  rating,
  leader,
  top,
  dance,
}: {
  name: string;
  /** título de la canción que acaba de cantar */
  song?: string;
  /** en "Así va la noche" suena la música y la pantalla baila */
  dance?: boolean;
  reactions: number;
  /** quiénes le echaron más porras a esta canción (de más a menos) */
  fans?: Fan[];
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
  // flashes de cámara entre el público
  const flashes = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ left: 3 + seeded(i + 600) * 94, bottom: 4 + seeded(i + 700) * 22, delay: 1 + seeded(i + 800) * 2.6 })), []);
  const confetti = useMemo(
    () =>
      Array.from({ length: 110 }, (_, i) => {
        const ribbon = i % 5 === 0;
        const w = 8 + seeded(i + 400) * 10;
        return {
          left: seeded(i + 100) * 100,
          delay: seeded(i + 200) * 1.8,
          dur: 2.5 + seeded(i + 300) * 2.2,
          color: CONFETTI[i % CONFETTI.length],
          w: ribbon ? 5 : w,
          h: ribbon ? 34 + seeded(i + 500) * 26 : w * 0.45,
          ribbon,
        };
      }),
    [],
  );
  const chars = useMemo(() => letters(name), [name]);
  const nameDone = NAME_AT + chars.length * LETTER_GAP + 0.4;
  const shown = useCountUp(reactions, (nameDone + 0.5) * 1000, 1200);
  const isLeader = !!leader && leader.reactions > 0 && leader.name === name;
  // nombres largos (duetos) bajan de tamaño para que quepan en una o dos líneas
  const nameSize = chars.length > 22 ? 'text-[clamp(2.6rem,6.5vw,6.5rem)]' : chars.length > 12 ? 'text-[clamp(3rem,8.5vw,8.5rem)]' : 'text-[clamp(3.5rem,11vw,11rem)]';

  if (showTop && top) {
    return (
      <div className="fade-in-slow relative isolate flex min-h-0 flex-1 flex-col items-center gap-[3vh] px-[5vw] pb-[17vh] pt-[5vh]">
        <StageBackdrop rays />
        {dance && <Dance />}
        <p className="beat shrink-0 font-display text-[clamp(2.5rem,min(6vw,10vh),7rem)] font-black leading-none">
          <span className="beat-tilt">🏆</span> <span className="title-gold">Así va la noche</span>
        </p>
        {/* La letra crece hasta llenar el espacio y se encoge si hay mucho: se lee desde lejos y nunca se sale. */}
        <FitBox className="w-full max-w-[1500px] flex-1" min={12} max={60}>
          {top}
        </FitBox>
      </div>
    );
  }

  // cada renglón entra después del anterior
  const at = { song: nameDone + 0.1, stats: nameDone + 0.45, stars: nameDone + 0.8, fans: nameDone + 1.4, leader: nameDone + 2.1 };
  const topFans = fans.slice(0, 3);
  const sec = (x: number) => `${x.toFixed(2)}s`;

  return (
    <div className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden bg-stage">
      <StageLights rays focus="40%" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[34vh]" aria-hidden>
        <Crowd cheer className="h-full" />
        {flashes.map((f, i) => (
          <span key={i} className="camera-flash" style={{ left: `${f.left}%`, bottom: `${f.bottom}vh`, animationDelay: `${f.delay}s` }} />
        ))}
      </div>
      {confetti.map((c, i) => (
        <span
          key={i}
          aria-hidden
          className={`${c.ribbon ? 'bravo-ribbon' : 'confetti rounded-sm'} absolute top-0`}
          style={{ left: `${c.left}%`, width: c.w, height: c.h, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }}
        />
      ))}

      {/* Todo cabe en la pantalla: si hay muchos renglones (fans, estrellas, nombres largos), se encoge. */}
      <ScaleToFit className="z-10 w-full flex-1">
      <div className="flex flex-col items-center justify-center gap-[2.5vh] px-8 pb-[22vh] pt-[3vh] text-center">
        <p className="bravo-stamp stamp text-[clamp(3rem,8vw,8rem)] font-black leading-none">¡Bravo!</p>

        <h2 className={`gold-glow font-display font-black leading-[0.95] tracking-tight ${nameSize}`} aria-label={name}>
          {chars.map((ch, i) =>
            ch === ' ' ? (
              <span key={i}> </span>
            ) : (
              <span key={i} className="bravo-letter" aria-hidden style={{ animationDelay: `${(NAME_AT + i * LETTER_GAP).toFixed(3)}s` }}>
                {ch}
              </span>
            ),
          )}
        </h2>

        {song && (
          <p className="bravo-rise line-clamp-2 max-w-[75vw] text-balance text-[clamp(1.3rem,2.5vw,2.4rem)] leading-tight text-muted" style={{ animationDelay: sec(at.song) }}>
            cantó <span className="font-semibold italic text-ink">«{song}»</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-x-[4vw] gap-y-3">
          {reactions > 0 && (
            <p className="bravo-rise font-display text-[clamp(2.2rem,5vw,5rem)] font-black text-cyan [text-shadow:0_0_0.4em_rgb(61_224_255/0.45)]" style={{ animationDelay: sec(at.stats) }}>
              🔥 <span className="tabular-nums">{shown}</span> <span className="text-[0.55em] font-bold">{reactions === 1 ? 'reacción' : 'reacciones'}</span>
            </p>
          )}
          {rating && <Stars avg={rating.avg} count={rating.count} at={at.stars} />}
        </div>

        {topFans.length > 0 && (
          <div className="bravo-rise flex flex-col items-center gap-[1vh]" style={{ animationDelay: sec(at.fans) }}>
            <p className="font-display text-[clamp(1rem,1.8vw,1.6rem)] font-bold text-amber/90">📣 {topFans.length === 1 ? 'Su fan número uno' : 'Los que más le echaron porras'}</p>
            <ul className="flex flex-wrap items-center justify-center gap-[1vw]">
              {topFans.map((f, i) => (
                <li
                  key={f.participantId}
                  className={`flex items-baseline gap-2 rounded-full px-[1.2em] py-[0.25em] font-display font-black ${
                    i === 0 ? 'bg-pink text-[clamp(1.3rem,2.6vw,2.4rem)] text-white shadow-[0_0_2rem_rgb(255_61_139/0.45)]' : 'bg-white/10 text-[clamp(1.1rem,2vw,1.8rem)]'
                  }`}
                >
                  <span aria-hidden>{['🥇', '🥈', '🥉'][i]}</span>
                  <span className="max-w-[22vw] truncate">{f.name}</span>
                  <span className="text-[0.65em] font-bold opacity-80 tabular-nums">{f.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isLeader ? (
          <p
            className="bravo-rise rounded-full bg-amber px-7 py-2 font-display text-[clamp(1.4rem,2.6vw,2.4rem)] font-black text-stage shadow-[0_0_2.5rem_rgb(255_182_39/0.5)]"
            style={{ animationDelay: sec(at.leader) }}
          >
            👑 ¡Va ganando la noche!
          </p>
        ) : (
          leader && (
            <p className="bravo-rise text-[clamp(1.1rem,1.8vw,1.7rem)] text-muted" style={{ animationDelay: sec(at.leader) }}>
              👑 Va ganando la noche: <b className="text-ink">{leader.name}</b> con {leader.reactions} {leader.reactions === 1 ? 'reacción' : 'reacciones'}
            </p>
          )
        )}
      </div>
      </ScaleToFit>

      <div className="bravo-flash" aria-hidden />
    </div>
  );
}

/** Estrellas que se llenan una por una. */
function Stars({ avg, count, at }: { avg: number; count: number; at: number }) {
  return (
    <p className="flex items-center gap-3 font-display text-[clamp(2.2rem,5vw,5rem)] font-black text-amber" aria-label={`${avg.toFixed(1)} estrellas, ${count} votos`}>
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((s) => {
          const fill = Math.max(0, Math.min(1, avg - (s - 1)));
          return (
            <span key={s} className="bravo-star relative text-amber/25" style={{ animationDelay: `${(at + s * 0.12).toFixed(2)}s` }}>
              ★
              <span className="absolute inset-0 overflow-hidden text-amber" style={{ width: `${fill * 100}%` }}>
                ★
              </span>
            </span>
          );
        })}
      </span>
      <span className="bravo-rise text-[0.6em]" style={{ animationDelay: `${(at + 0.8).toFixed(2)}s` }}>
        {avg.toFixed(1)} <span className="text-[0.6em] font-semibold text-muted">· {count} {count === 1 ? 'voto' : 'votos'}</span>
      </span>
    </p>
  );
}
