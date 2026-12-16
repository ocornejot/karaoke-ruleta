'use client';

import { useEffect, useRef } from 'react';
import { loadYouTube, YT_ENDED, type YTPlayer } from './youtube';

/** Video a pantalla completa. Montar con key={turn.id} para cambiar de video. */
export function Player({ videoId, paused, onEnded, onFailed }: { videoId: string; paused: boolean; onEnded: () => void; onFailed: () => void }) {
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
    const el = document.createElement('div');
    host.current?.appendChild(el);
    loadYouTube().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(el, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: (e) => {
            if (!pausedRef.current) e.target.playVideo();
          },
          onStateChange: (e) => {
            if (e.data === YT_ENDED) handlers.current.onEnded();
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
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
  }, [videoId]);

  return <div ref={host} className="absolute inset-0 bg-black [&>*]:h-full [&>*]:w-full" />;
}
