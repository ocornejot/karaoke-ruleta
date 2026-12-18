'use client';

// Tipos mínimos de la YouTube IFrame Player API.
export interface YTPlayer {
  playVideo(): void;
  getPlayerState?(): number;
  pauseVideo(): void;
  destroy(): void;
  getDuration(): number;
  getCurrentTime(): number;
  setVolume(v: number): void;
  /** no documentada, pero es la forma conocida de quitar los subtítulos */
  unloadModule?(name: string): void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YTNamespace> | null = null;

export function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return loading;
}

export const YT_ENDED = 0;
export const YT_PLAYING = 1;

/** Parámetros del reproductor. `cc_load_policy: 0`: sin subtítulos por defecto (la letra ya viene en el video karaoke). */
export const PLAYER_VARS = { autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3 } as const;

/**
 * YouTube a veces prende los subtítulos solo (idioma del navegador o porque el dueño los dejó forzados).
 * Se descarga el módulo de subtítulos; hay que llamarlo al estar listo y cada vez que empieza a sonar.
 */
export function hideCaptions(player: Pick<YTPlayer, 'unloadModule'>): void {
  for (const m of ['captions', 'cc']) {
    try {
      player.unloadModule?.(m);
    } catch {
      /* versión del reproductor sin ese módulo */
    }
  }
}
