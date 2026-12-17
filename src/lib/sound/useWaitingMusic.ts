'use client';

import { useEffect, useRef } from 'react';
import { beatStep, type BeatState } from './beat';

/** de fondo, solo acompañamiento: nunca debe sonar fuerte */
const VOLUME = 0.25;

/** Se turnan: al terminar una sigue la otra (todas normalizadas al mismo volumen). */
const TRACKS = ['/sounds/espera-1.mp3', '/sounds/espera-2.mp3', '/sounds/espera-3.mp3', '/sounds/espera-4.mp3'];

/** barras del ecualizador de la pantalla */
export const BANDS = 16;

const BASS_FROM = 4;
const BASS_TO = 14;
const EQ_FROM = 3;
const EQ_TO = 23;

interface Rig {
  audio: HTMLAudioElement;
  ctx: AudioContext | null;
  analyser: AnalyserNode | null;
  /** volumen que pone el admin; va DESPUÉS del analizador para que el baile no se apague al bajarle */
  gain: GainNode | null;
  level: number;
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
    // 4096 → ~10.8 Hz por bin: suficiente detalle para repartir los bajos en barras.
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = rig.level;
    ctx.createMediaElementSource(rig.audio).connect(analyser);
    analyser.connect(gain);
    gain.connect(ctx.destination);
    rig.ctx = ctx;
    rig.analyser = analyser;
    rig.gain = gain;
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
export function useWaitingMusic(shouldPlay: boolean, level = 1): void {
  const rig = useRef<Rig | null>(null);
  const levelRef = useRef(level);
  // Al cambiar el volumen: baja/sube suave sin cortar la canción.
  useEffect(() => {
    levelRef.current = level;
    const r = rig.current;
    if (!r) return;
    r.level = level;
    if (r.gain && r.ctx) r.gain.gain.setTargetAtTime(level, r.ctx.currentTime, 0.3);
    else if (!r.audio.paused) r.audio.volume = VOLUME * level;
  }, [level]);

  useEffect(() => {
    if (!rig.current) {
      let i = Math.floor(Math.random() * TRACKS.length);
      const audio = Object.assign(new Audio(TRACKS[i]), { volume: VOLUME });
      audio.addEventListener('ended', () => {
        i = (i + 1) % TRACKS.length;
        audio.src = TRACKS[i];
        void audio.play().catch(() => {});
      });
      rig.current = { audio, ctx: null, analyser: null, gain: null, level: levelRef.current };
    }
    const r = rig.current;
    const a = r.audio;

    // Análisis en cada cuadro mientras haya música sonando.
    let raf = 0;
    let state: BeatState = { avg: 0, beat: 0 };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bins = new Uint8Array(2048);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!r.analyser || a.paused || reduced) {
        setVars(0, Array(BANDS).fill(0));
        return;
      }
      r.analyser.getByteFrequencyData(bins);
      // Solo bajos: el golpe sale de ~40–150 Hz (bins 4..14).
      let bassSum = 0;
      for (let j = BASS_FROM; j <= BASS_TO; j++) bassSum += bins[j];
      state = beatStep(state, bassSum / ((BASS_TO - BASS_FROM + 1) * 255));
      // Las barras también son solo bajos: ~30–250 Hz (bins 3..23), una por bin, simétricas desde el centro.
      const bands = Array.from({ length: BANDS }, (_, k) => {
        const half = BANDS / 2;
        const j = EQ_FROM + Math.round((Math.abs(k - half + 0.5) / half) * (EQ_TO - EQ_FROM));
        return bins[j] / 255;
      });
      setVars(state.beat, bands);
    };

    if (shouldPlay) {
      // Con Web Audio el volumen lo pone el GainNode; sin él (si falló), el propio elemento.
      a.volume = r.gain ? VOLUME : VOLUME * r.level;
      const tryPlay = () => {
        connect(r);
        if (r.gain) a.volume = VOLUME;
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
