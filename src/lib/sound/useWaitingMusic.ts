'use client';

import { useEffect, useRef } from 'react';
import { beatStep, type BeatState } from './beat';

/** de fondo, solo acompañamiento: nunca debe sonar fuerte */
const VOLUME = 0.25;

/** Se turnan: al terminar una sigue la otra (todas normalizadas al mismo volumen). */
const TRACKS = ['/sounds/espera-1.mp3', '/sounds/espera-2.mp3', '/sounds/espera-3.mp3', '/sounds/espera-4.mp3'];

/** barras del ecualizador de la pantalla */
export const BANDS = 16;

interface Rig {
  audio: HTMLAudioElement;
  ctx: AudioContext | null;
  analyser: AnalyserNode | null;
}

/**
 * Conecta la música a un analizador (solo una vez por elemento: es regla del navegador).
 * Si algo falla, la música suena igual, solo que sin "bailar".
 */
function connect(rig: Rig): void {
  if (rig.ctx) return;
  try {
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    ctx.createMediaElementSource(rig.audio).connect(analyser);
    analyser.connect(ctx.destination);
    rig.ctx = ctx;
    rig.analyser = analyser;
  } catch {
    rig.ctx = null;
  }
}

/** Publica en CSS: --beat (golpe de bajos 0..1) y --b0..--b15 (ecualizador 0..1). */
function setVars(beat: number, bands: number[]): void {
  const st = document.documentElement.style;
  st.setProperty('--beat', beat.toFixed(3));
  bands.forEach((v, i) => st.setProperty(`--b${i}`, v.toFixed(3)));
}

/**
 * Musiquita de espera, turnando pistas, y la interfaz "bailando" con ella.
 * Empieza con el primer clic (reglas de autoplay del navegador).
 */
export function useWaitingMusic(shouldPlay: boolean): void {
  const rig = useRef<Rig | null>(null);

  useEffect(() => {
    if (!rig.current) {
      let i = Math.floor(Math.random() * TRACKS.length);
      const audio = Object.assign(new Audio(TRACKS[i]), { volume: VOLUME });
      audio.addEventListener('ended', () => {
        i = (i + 1) % TRACKS.length;
        audio.src = TRACKS[i];
        void audio.play().catch(() => {});
      });
      rig.current = { audio, ctx: null, analyser: null };
    }
    const r = rig.current;
    const a = r.audio;

    // Análisis en cada cuadro mientras haya música sonando.
    let raf = 0;
    let state: BeatState = { avg: 0, beat: 0 };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bins = new Uint8Array(512);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!r.analyser || a.paused || reduced) {
        setVars(0, Array(BANDS).fill(0));
        return;
      }
      r.analyser.getByteFrequencyData(bins);
      const bass = (bins[1] + bins[2] + bins[3] + bins[4]) / (4 * 255);
      state = beatStep(state, bass);
      // Bandas espaciadas de forma logarítmica (bins 2..~180 ≈ 90 Hz..8 kHz).
      const bands = Array.from({ length: BANDS }, (_, k) => {
        const from = Math.floor(2 * Math.pow(90, k / BANDS));
        const to = Math.max(from + 1, Math.floor(2 * Math.pow(90, (k + 1) / BANDS)));
        let sum = 0;
        for (let j = from; j < to; j++) sum += bins[j];
        return sum / ((to - from) * 255);
      });
      setVars(state.beat, bands);
    };

    if (shouldPlay) {
      a.volume = VOLUME;
      const tryPlay = () => {
        connect(r);
        void r.ctx?.resume().catch(() => {});
        void a.play().catch(() => {});
      };
      tryPlay();
      raf = requestAnimationFrame(tick);
      window.addEventListener('pointerdown', tryPlay);
      return () => {
        window.removeEventListener('pointerdown', tryPlay);
        cancelAnimationFrame(raf);
        setVars(0, Array(BANDS).fill(0));
      };
    }
    // Se apaga poco a poco.
    const start = a.volume;
    let n = 0;
    const id = setInterval(() => {
      n++;
      a.volume = Math.max(0, start * (1 - n / 15));
      if (n >= 15) {
        clearInterval(id);
        a.pause();
      }
    }, 100);
    return () => clearInterval(id);
  }, [shouldPlay]);

  useEffect(
    () => () => {
      rig.current?.audio.pause();
      void rig.current?.ctx?.close().catch(() => {});
    },
    [],
  );
}
