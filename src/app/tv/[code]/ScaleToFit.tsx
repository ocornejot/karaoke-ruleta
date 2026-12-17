'use client';

import { useLayoutEffect, useRef } from 'react';

/**
 * La tele es lo que todos ven: nada puede salirse de la pantalla. Si el contenido no cabe en el alto
 * disponible (laptop chica, barra del navegador, mucha gente), se encoge parejo, como un zoom,
 * y queda centrado de arriba a abajo. Si sí cabe, se queda a tamaño normal.
 */
export function ScaleToFit({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = box.current;
    const el = inner.current;
    if (!outer || !el) return;
    const fit = () => {
      const W = outer.clientWidth;
      const H = outer.clientHeight;
      el.style.width = `${W}px`;
      el.style.transform = 'none';
      const s = Math.min(1, H / Math.max(1, el.offsetHeight));
      // Al encoger, se aprovecha el ancho extra (menos renglones), así que con `s` siempre cabe.
      el.style.width = `${W / s}px`;
      const h = el.offsetHeight * s;
      el.style.transform = `translateY(${Math.max(0, (H - h) / 2)}px) scale(${s})`;
    };
    fit();
    void document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(outer);
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  return (
    <div ref={box} className={`relative min-h-0 min-w-0 ${className}`}>
      <div ref={inner} className="absolute left-0 top-0 origin-top-left">
        {children}
      </div>
    </div>
  );
}
