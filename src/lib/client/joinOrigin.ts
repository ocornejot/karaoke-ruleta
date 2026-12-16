const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * En pruebas locales la TV se abre en localhost (YouTube no deja reproducir en http://192.168.x.x),
 * pero los celulares necesitan la IP de la red: el QR usa esa IP. En producción no cambia nada.
 */
export function joinOrigin(origin: string, lanHost: string): string {
  if (!lanHost) return origin;
  const url = new URL(origin);
  if (!LOCAL.has(url.hostname)) return origin;
  url.hostname = lanHost;
  return url.origin;
}

/** La TV se abrió con la IP de esta computadora (YouTube no reproducirá los videos). */
export function isLanTv(hostname: string, lanHost: string): boolean {
  return !!lanHost && hostname === lanHost;
}
