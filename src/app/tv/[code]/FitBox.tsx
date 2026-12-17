'use client';

import { useLayoutEffect, useRef } from 'react';

/**
 * Ajusta el tamaño de letra del contenido (que debe medirse en `em`) para que quepa en el alto
 * disponible: con poco contenido se ve grande; cuando crece, se encoge en vez de encimarse.
 */
export function FitBox({ min = 12, max = 40, className = '', children }: { min?: number; max?: number; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = box.current;
    const el = inner.current;
    if (!outer || !el) return;
    const fit = () => {
      let lo = min;
      let hi = max + 1;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        el.style.fontSize = `${mid}px`;
        if (el.scrollHeight <= outer.clientHeight && el.scrollWidth <= outer.clientWidth) lo = mid;
        else hi = mid;
      }
      el.style.fontSize = `${lo}px`;
    };
    fit();
    void document.fonts?.ready.then(fit);
    // Vuelve a ajustar si cambia el espacio o el contenido (más reacciones, más gente).
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [min, max]);

  return (
    <div ref={box} className={`flex min-h-0 flex-col justify-center overflow-hidden ${className}`}>
      <div ref={inner}>{children}</div>
    </div>
  );
}
