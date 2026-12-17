'use client';

import { useEffect, useRef } from 'react';
import { endAt } from '@/lib/party/trim';
import { loadYouTube, YT_ENDED, type YTPlayer } from './youtube';

/**
 * Video a pantalla completa. Montar con key={turn.id + reinicios} para cambiar de video.
 * Arranca en `start` y da la canción por terminada unos segundos antes del final (sin el outro).
 */
export function Player({
  videoId,
  start,
  paused,
  onEnded,
  onFailed,
}: {
  videoId: string;
  start: number;
  paused: boolean;
  onEnded: () => void;
  onFailed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const handlers = useRef({ onEnded, onFailed });
  const pausedRef = useRef(paused);

  useEffect(() => {
    handlers.current = { onEnded, onFailed };
  }, [onEnded, onFailed]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!player.current) return;
    if (paused) player.current.pauseVideo();
    else player.current.playVideo();
  }, [paused]);

  useEffect(() => {
    let cancelled = false;
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      handlers.current.onEnded();
    };
    // Corta el outro: cuando falten unos segundos, la canción se da por terminada.
    const watch = setInterval(() => {
      const p = player.current;
      if (!p || pausedRef.current || typeof p.getDuration !== 'function') return;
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
        playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1, start },
        events: {
          onReady: (e) => {
            if (!pausedRef.current) e.target.playVideo();
          },
          onStateChange: (e) => {
            if (e.data === YT_ENDED) finish();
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
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
  }, [videoId, start]);

  return <div ref={host} className="absolute inset-0 bg-black [&>*]:h-full [&>*]:w-full" />;
}
