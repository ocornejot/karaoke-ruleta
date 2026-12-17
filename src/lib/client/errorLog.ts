'use client';

/** Últimos errores de la página, para mandarlos con un reporte sin que nadie tenga que explicarlos. */
const recent: string[] = [];
let installed = false;

function push(msg: string) {
  recent.push(`${new Date().toLocaleTimeString('es-MX')} ${msg}`.slice(0, 300));
  if (recent.length > 10) recent.shift();
}

export function installErrorLog(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => push(e.message || 'error'));
  window.addEventListener('unhandledrejection', (e) => push(`promesa: ${String((e.reason as Error)?.message ?? e.reason)}`));
}

export function recentErrors(): string[] {
  return [...recent];
}
