'use client';

import { useEffect, useRef } from 'react';

/** de fondo, solo acompañamiento: nunca debe sonar fuerte */
const VOLUME = 0.18;

/** Musiquita de espera en loop. Empieza con el primer clic (reglas de autoplay del navegador). */
export function useWaitingMusic(shouldPlay: boolean): void {
  const el = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    el.current ??= Object.assign(new Audio('/sounds/espera.mp3'), { loop: true, volume: VOLUME });
    const a = el.current;
    if (shouldPlay) {
      a.volume = VOLUME;
      const tryPlay = () => void a.play().catch(() => {});
      tryPlay();
      window.addEventListener('pointerdown', tryPlay);
      return () => window.removeEventListener('pointerdown', tryPlay);
    }
    // Se apaga poco a poco.
    const start = a.volume;
    let i = 0;
    const id = setInterval(() => {
      i++;
      a.volume = Math.max(0, start * (1 - i / 15));
      if (i >= 15) {
        clearInterval(id);
        a.pause();
      }
    }, 100);
    return () => clearInterval(id);
  }, [shouldPlay]);

  useEffect(() => () => el.current?.pause(), []);
}
