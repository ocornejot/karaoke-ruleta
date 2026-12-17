import type { CSSProperties } from 'react';

/** Reparte los elementos entre las bandas graves/medias (las que más se mueven) e inclina a izquierda y derecha. */
export function danceStyle(i: number): CSSProperties {
  const band = (i * 5) % 11;
  return { ['--v' as string]: `var(--b${band}, 0)`, ['--tilt' as string]: `${i % 2 ? -6 : 6}deg` };
}

/** Íconos: golpe de bajos, alternando el giro. */
export function iconStyle(i: number): CSSProperties {
  return { ['--tilt' as string]: `${i % 2 ? 16 : -16}deg` };
}
