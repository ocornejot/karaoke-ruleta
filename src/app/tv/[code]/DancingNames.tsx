'use client';

import { useLayoutEffect, useRef } from 'react';
import type { PartyView } from '@/lib/party/view';
import { danceStyle } from './danceStyle';

const MIN_PX = 18;
const MAX_PX = 140;

/**
 * Los participantes en grande, bailando. El tamaño de letra se ajusta solo para que quepan todos
 * en el espacio disponible: con pocos se ven enormes, con muchos se encogen sin desbordarse.
 */
export function DancingNames({ view, highlight }: { view: PartyView; /** nombres a resaltar (quienes faltan); por defecto, quienes no tienen canción */ highlight?: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const key = view.participants.map((p) => `${p.id}:${p.name}:${p.queue.length}`).join('|');

  useLayoutEffect(() => {
    const outer = box.current;
    const inner = list.current;
    if (!outer || !inner) return;
    const fit = () => {
      // Búsqueda binaria del tamaño más grande que cabe (alto y ancho).
      let lo = MIN_PX;
      let hi = MAX_PX;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        inner.style.fontSize = `${mid}px`;
        // Un nombre más ancho que el espacio, centrado, se saldría por los dos lados sin que scrollWidth lo note:
        // también revisamos el nombre más ancho (con un poco de aire para el baile).
        const widest = Math.max(0, ...Array.from(inner.children, (c) => (c as HTMLElement).offsetWidth));
        const fits = inner.scrollHeight <= outer.clientHeight && inner.scrollWidth <= outer.clientWidth && widest <= outer.clientWidth * 0.94;
        if (fits) lo = mid;
        else hi = mid;
      }
      inner.style.fontSize = `${lo}px`;
    };
    fit();
    // Con la tipografía final los nombres miden distinto: vuelve a ajustar cuando cargue.
    void document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [key]);

  if (view.participants.length === 0) {
    return <p className="text-3xl text-muted">Nadie se ha unido todavía…</p>;
  }

  const waitingFor = new Set(highlight ?? view.reminder);

  return (
    // El padding deja aire para que el brinco del baile no se corte.
    <div ref={box} className="min-h-0 w-full flex-1 overflow-hidden py-[0.4em]">
      <ul ref={list} className="flex flex-wrap content-center items-center justify-center gap-x-[0.55em] gap-y-[0.25em] leading-tight">
        {view.participants.map((p, i) => {
          const songs = p.queue.filter((q) => !q.invalid).length;
          return (
            <li key={p.id} className="pop-in" style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}>
              <span
                style={danceStyle(i)}
                className={`dance whitespace-nowrap font-display font-extrabold ${
                  waitingFor.has(p.name) ? 'text-cyan' : songs > 0 ? 'text-ink' : 'text-ink/55'
                }`}
              >
                {p.name}
                {songs > 0 && <sup className="ml-[0.12em] align-super text-[0.4em] font-bold text-amber">{songs}🎵</sup>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
