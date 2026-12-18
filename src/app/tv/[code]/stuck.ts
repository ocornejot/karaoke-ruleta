/** Cuánto esperar a que el video arranque solo antes de pedir ayuda (carga lenta, anuncios, etc.). */
export const STUCK_MS = 6000;

/**
 * ¿El video cargó pero no arrancó? Pasa si Chrome no deja empezar un video en una ventana que no se ve
 * (tapada o en otra pestaña) o si bloquea que arranque con sonido. Una pausa a propósito no cuenta.
 */
export function videoStuck(s: { ready: boolean; started: boolean; paused: boolean; fading: boolean; msSinceReady: number }): boolean {
  return s.ready && !s.started && !s.paused && !s.fading && s.msSinceReady > STUCK_MS;
}
