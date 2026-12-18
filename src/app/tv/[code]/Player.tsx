'use client';

import { useEffect, useRef, useState } from 'react';
import { endAt } from '@/lib/party/trim';
import { videoStuck } from './stuck';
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

/** Manda un reporte automático para poder ver después por qué no arrancó un video. */
function reportStuck(videoId: string, p: YTPlayer | null) {
  let state: number | null = null;
  try {
    state = p?.getPlayerState?.() ?? null;
  } catch {
    /* ya no existe */
  }
  const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
  fetch('/api/report', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      from: 'tv',
      code: location.pathname.split('/')[2]?.toUpperCase(),
      text: 'Auto: el video no arrancó solo',
      context: {
        page: location.pathname,
        browser: navigator.userAgent,
        videoId,
        playerState: state,
        visible: document.visibilityState,
        focused: document.hasFocus(),
        activated: nav.userActivation?.hasBeenActive ?? null,
      },
    }),
  }).catch(() => {});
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
  // Red de seguridad: si el video cargó pero no arrancó (Chrome lo frena si la ventana no se ve
  // o si no deja empezar con sonido), se reintenta y se ofrece un botón para arrancarlo a mano.
  const [stuck, setStuck] = useState(false);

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
    let started = false;
    let readyAt: number | null = null;
    let reported = false;
    const kick = () => {
      if (started || pausedRef.current || fadingRef.current) return;
      try {
        player.current?.playVideo();
      } catch {
        /* ya no existe */
      }
    };
    // Al volver a la ventana, Chrome ya deja que suene: se le vuelve a dar play.
    const onVisible = () => {
      if (document.visibilityState === 'visible') kick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', kick);
    const finish = () => {
      if (ended) return;
      ended = true;
      handlers.current.onEnded();
    };
    // Corta el outro: cuando falten unos segundos, la canción se da por terminada.
    const watch = setInterval(() => {
      const p = player.current;
      const isStuck = videoStuck({
        ready: readyAt !== null,
        started,
        paused: pausedRef.current,
        fading: fadingRef.current,
        msSinceReady: readyAt === null ? 0 : Date.now() - readyAt,
      });
      if (isStuck) {
        kick();
        setStuck(true);
        if (!reported) {
          reported = true;
          reportStuck(videoId, p);
        }
      }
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
            readyAt = Date.now();
          },
          onStateChange: (e) => {
            if (e.data === YT_ENDED) finish();
            // Los subtítulos se cargan al empezar a sonar: se vuelven a quitar ahí.
            if (e.data === YT_PLAYING) {
              started = true;
              setStuck(false);
              if (player.current) hideCaptions(player.current);
            }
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
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', kick);
      stopRamp?.();
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
  }, [videoId, start]);

  return (
    <>
      <div ref={host} className="video-in absolute inset-0 bg-black [&>*]:h-full [&>*]:w-full" />
      {stuck && (
        <button
          type="button"
          onClick={() => {
            try {
              player.current?.playVideo();
            } catch {
              /* ya no existe */
            }
          }}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[2vh] bg-black/70 text-center text-white"
        >
          <span className="text-[min(14vh,9vw)] leading-none">▶</span>
          <span className="title-gold font-display text-[min(6vh,4vw)] font-black">Toca aquí para que empiece la canción</span>
          <span className="text-[min(2.6vh,1.8vw)] text-white/70">Chrome no la dejó arrancar sola. Deja esta ventana a la vista para que no vuelva a pasar.</span>
        </button>
      )}
    </>
  );
}
