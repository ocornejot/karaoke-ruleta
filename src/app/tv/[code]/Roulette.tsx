'use client';

import { singers } from '@/lib/party/duet';
import { useEffect, useState } from 'react';
import { SPIN_ANIM_MS } from '@/lib/party/director';
import { thumb } from '@/lib/client/thumb';
import type { PartyView } from '@/lib/party/view';
import { UpNext } from './UpNext';
import { LABEL, wheelLabel } from './wheelLabel';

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
    const t = setTimeout(() => setLanded(true), SPIN_ANIM_MS);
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
        <Bulbs />
        <div className={`absolute -top-6 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[22px] border-t-[40px] border-x-transparent drop-shadow-lg ${landed ? 'border-t-pink' : 'border-t-ink'}`} />
        <div
          className="relative h-[var(--D)] w-[var(--D)] rounded-full border-[12px] border-amber shadow-[0_0_0_4px_var(--stage),0_0_0_9px_rgb(255_61_139/0.9),0_0_90px_-6px_var(--pink)]"
          style={{
            // --D: el diámetro; los nombres se miden en fracciones de él (ver wheelLabel).
            ['--D' as string]: 'min(70vh, 620px)',
            background: `conic-gradient(${gradient})`,
            transform: `rotate(${rotation}deg)`,
            transition: `transform ${SPIN_ANIM_MS}ms cubic-bezier(0.2, 0.65, 0.12, 1)`,
          }}
        >
          {names.map((name, i) => {
            // Cada nombre del tamaño que quepa en su rebanada, sin encimarse con el de al lado.
            const label = wheelLabel(name, n, names);
            return (
              <div
                key={i}
                className="absolute inset-0 flex justify-center transition-opacity duration-500"
                style={{ transform: `rotate(${(i + 0.5) * slice}deg)`, opacity: landed && i !== chosen ? 0.3 : 1 }}
              >
                <span
                  className="overflow-hidden text-ellipsis whitespace-nowrap font-display font-extrabold leading-none text-stage [writing-mode:vertical-rl]"
                  style={{
                    fontSize: `calc(var(--D) * ${label.font})`,
                    marginTop: `calc(var(--D) * ${(0.5 - LABEL.start).toFixed(3)})`,
                    maxHeight: `calc(var(--D) * ${LABEL.room})`,
                  }}
                  title={name}
                >
                  {label.text}
                </span>
              </div>
            );
          })}
          {landed && (
            <div
              className="fade-in-slow absolute inset-0 rounded-full"
              style={{
                background: `conic-gradient(rgba(10,4,20,0.6) 0deg ${chosen * slice}deg, transparent ${chosen * slice}deg ${(chosen + 1) * slice}deg, rgba(10,4,20,0.6) ${(chosen + 1) * slice}deg)`,
              }}
            />
          )}
          <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-stage ring-8 ring-amber" />
        </div>
      </div>
      <div className="w-[32vw] min-w-[280px]">
        {landed ? (
          <div className="pop-in">
            <p className="stamp text-[clamp(2.2rem,4vw,4rem)]">¡Sigue!</p>
            <p className="title-gold mt-3 font-display text-[clamp(3rem,7vw,7rem)] font-black leading-[0.95]">{singer}</p>
            {turn.song?.partnerName && <p className="mt-2 font-display text-4xl font-extrabold text-cyan">🤝 a dueto con {turn.song.partnerName}</p>}
            {turn.song && <img src={thumb(turn.song.videoId)} alt="" className="mt-6 w-64 rounded-xl shadow-lg" />}
            <p className="mt-4 text-3xl text-ink/90">{turn.song?.title ?? '¡Le toca elegir canción!'}</p>
            {turn.song?.dedication && <p className="mt-4 font-display text-4xl font-extrabold text-amber">🎁 {turn.song.dedication}</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            <p className="stamp stamp-pink text-[clamp(2.5rem,4.5vw,4.5rem)]">¡Girando!</p>
            <UpNext view={view} max={6} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Solo una persona podía salir: no tiene caso girar, se anuncia directo. */
export function LastOfRound({ view }: { view: PartyView }) {
  const turn = view.turn!;
  const last = view.sungThisRound.length > 0;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-10 text-center">
      <p className="pop-in stamp text-[clamp(2.2rem,4vw,4rem)]">{last ? '¡El último de la ronda!' : '¡Sigue!'}</p>
      <p className="pop-in title-gold font-display text-[clamp(4rem,11vw,10rem)] font-black leading-[0.95]">{singers(turn)}</p>
      {turn.song?.partnerName && <p className="pop-in font-display text-4xl font-extrabold text-cyan">🤝 ¡A dueto!</p>}
      {turn.song && <img src={thumb(turn.song.videoId)} alt="" className="fade-in-slow mt-4 w-72 rounded-xl shadow-lg" />}
      <p className="fade-in-slow text-3xl text-ink/90">{turn.song?.title ?? '¡Le toca elegir canción!'}</p>
      {turn.song?.dedication && <p className="font-display text-4xl font-extrabold text-amber">🎁 {turn.song.dedication}</p>}
    </div>
  );
}

/** Focos de marquesina alrededor de la rueda: se prenden y apagan alternados. */
function Bulbs() {
  return (
    <div className="pointer-events-none absolute -inset-[34px] z-10" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        return (
          <span
            key={i}
            className="marquee-bulb absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${50 + 49 * Math.sin(a)}%`, top: `${50 - 49 * Math.cos(a)}%`, animationDelay: i % 2 ? '0.35s' : '0s' }}
          />
        );
      })}
    </div>
  );
}
