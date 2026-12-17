/** Reportes de errores que mandan desde la tele o el cel. */
import { timingSafeEqual } from 'node:crypto';

export const MAX_TEXT = 1000;
export const MAX_CONTEXT = 4000;
const MAX_NAME = 40;

export type ContextValue = string | number | boolean | null | string[];

export interface Report {
  id: string;
  at: number;
  from: 'tv' | 'cel';
  /** código de la fiesta, si se sabe */
  code?: string;
  /** quién lo reporta (en el cel) */
  name?: string;
  text: string;
  /** lo que se captura solo: pantalla, ronda, navegador, últimos errores… */
  context: Record<string, ContextValue>;
}

export interface ReportStore {
  add(report: Report): Promise<void>;
  /** del más nuevo al más viejo */
  list(limit: number): Promise<Report[]>;
}

const isStr = (v: unknown): v is string => typeof v === 'string';

function cleanContext(raw: unknown): Record<string, ContextValue> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, ContextValue> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 30)) {
    const key = k.slice(0, 40);
    if (typeof v === 'string') out[key] = v.slice(0, 1500);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[key] = v;
    else if (Array.isArray(v)) out[key] = v.filter(isStr).slice(0, 10).map((s) => s.slice(0, 300));
  }
  // Si aun así es enorme, se van quitando las entradas más grandes.
  while (JSON.stringify(out).length > MAX_CONTEXT) {
    const biggest = Object.keys(out).sort((a, b) => JSON.stringify(out[b]).length - JSON.stringify(out[a]).length)[0];
    out[biggest] = typeof out[biggest] === 'string' ? (out[biggest] as string).slice(0, 200) + '…' : '…';
    if (JSON.stringify(out).length > MAX_CONTEXT && out[biggest] === '…') delete out[biggest];
  }
  return out;
}

/** Valida y recorta lo que llega del navegador. null si no sirve. */
export function cleanReport(raw: unknown, now: number, id: string): Report | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.from !== 'tv' && r.from !== 'cel') return null;
  const text = isStr(r.text) ? r.text.trim().slice(0, MAX_TEXT) : '';
  if (!text) return null;
  const code = isStr(r.code) && /^[a-z]{4}$/i.test(r.code.trim()) ? r.code.trim().toUpperCase() : undefined;
  const name = isStr(r.name) && r.name.trim() ? r.name.trim().slice(0, MAX_NAME) : undefined;
  return {
    id,
    at: now,
    from: r.from,
    ...(code ? { code } : {}),
    ...(name ? { name } : {}),
    text,
    context: cleanContext(r.context),
  };
}

export function createMemoryReportStore(max = 500): ReportStore {
  const items: Report[] = [];
  return {
    async add(report) {
      items.push(report);
      if (items.length > max) items.splice(0, items.length - max);
    },
    async list(limit) {
      return items.slice(-limit).reverse();
    },
  };
}

/**
 * ¿Se pueden leer los reportes? Cerrado por defecto: en producción hace falta REPORTS_KEY y que ?k= coincida
 * (comparación en tiempo constante). Solo en la compu (desarrollo) se abren sin llave.
 */
export function canReadReports(k: string | undefined, env: { NODE_ENV?: string; REPORTS_KEY?: string } = process.env): boolean {
  const need = env.REPORTS_KEY;
  if (!need) return env.NODE_ENV === 'development';
  if (!k) return false;
  const a = Buffer.from(k);
  const b = Buffer.from(need);
  return a.length === b.length && timingSafeEqual(a, b);
}
