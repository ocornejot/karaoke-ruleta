'use client';

import { useEffect, useRef } from 'react';
import { endAt } from '@/lib/party/trim';
import { hideCaptions, loadYouTube, PLAYER_VARS, YT_ENDED, YT_PLAYING, type YTPlayer } from './youtube';

const FADE_IN_MS = 2000;
const FADE_OUT_MS = 3000;

/** Sube o baja el volumen poco a poco. Devuelve con qué cancelarlo. */
function ramp(p: YTPlayer, from: number, to: number, ms: number, done?: () => void): () => void {
  const steps = 20;
  let i = 0;
  const id = setInterval(() => {
    i++;
    try {
      p.setVolume(Math.round(from + ((to - from) * i) / steps));
    } catch {
      /* el reproductor ya no existe */
    }
    if (i >= steps) {
      clearInterval(id);
      done?.();
    }
  }, ms / steps);
  return () => clearInterval(id);
}

/**
 * Video a pantalla completa. Montar con key={turn.id + reinicios} para cambiar de video.
 * Arranca en `start` subiendo el volumen, y da la canción por terminada unos segundos
 * antes del final (sin el outro). Con `fadingOut` baja el volumen mientras suenan los aplausos.
 */
export function Player({
  videoId,
  start,
  paused,
  fadingOut = false,
  onEnded,
  onFailed,
}: {
  videoId: string;
  start: number;
  paused: boolean;
  fadingOut?: boolean;
  onEnded: () => void;
  onFailed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const handlers = useRef({ onEnded, onFailed });
  const pausedRef = useRef(paused);
  const fadingRef = useRef(fadingOut);

  useEffect(() => {
    handlers.current = { onEnded, onFailed };
  }, [onEnded, onFailed]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!player.current || fadingRef.current) return;
    if (paused) player.current.pauseVideo();
    else player.current.playVideo();
  }, [paused]);

  // Salida suave: el karaoke se va apagando mientras entran los aplausos.
  useEffect(() => {
    fadingRef.current = fadingOut;
    const p = player.current;
    if (!fadingOut || !p) return;
    return ramp(p, 100, 0, FADE_OUT_MS, () => {
      try {
        p.pauseVideo();
      } catch {
        /* ya no existe */
      }
    });
  }, [fadingOut]);

  useEffect(() => {
    let cancelled = false;
    let ended = false;
    let stopRamp: (() => void) | undefined;
    const finish = () => {
      if (ended) return;
      ended = true;
      handlers.current.onEnded();
    };
    // Corta el outro: cuando falten unos segundos, la canción se da por terminada.
    const watch = setInterval(() => {
      const p = player.current;
      if (!p || pausedRef.current || fadingRef.current || typeof p.getDuration !== 'function') return;
      const end = endAt(p.getDuration());
      if (end !== null && p.getCurrentTime() >= end) finish();
    }, 500);
    const el = document.createElement('div');
    host.current?.appendChild(el);
    loadYouTube().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(el, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { ...PLAYER_VARS, start },
        events: {
          onReady: (e) => {
            // Entrada suave: empieza en silencio y sube el volumen.
            e.target.setVolume(0);
            hideCaptions(e.target);
            if (!pausedRef.current) e.target.playVideo();
            stopRamp = ramp(e.target, 0, 100, FADE_IN_MS);
          },
          onStateChange: (e) => {
            if (e.data === YT_ENDED) finish();
            // Los subtítulos se cargan al empezar a sonar: se vuelven a quitar ahí.
            if (e.data === YT_PLAYING && player.current) hideCaptions(player.current);
          },
          onError: (e) => {
            console.warn('YouTube no pudo reproducir el video, código', e.data);
            handlers.current.onFailed();
          },
        },
      });
    });
    return () => {
      cancelled = true;
      clearInterval(watch);
      stopRamp?.();
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
  }, [videoId, start]);

  return <div ref={host} className="video-in absolute inset-0 bg-black [&>*]:h-full [&>*]:w-full" />;
}
