import type { PartyAction } from '../party/types';
import type { PartyView } from '../party/view';
import type { CatalogEntry } from '../server/store';

export type ApiResult = { ok: true; view: PartyView } | { ok: false; error: string };

async function call(url: string, body: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    return res.ok ? { ok: true, view: data.view } : { ok: false, error: data.error ?? 'invalid' };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const api = {
  /** Beta cerrada: crear fiestas pide la clave (`need_key` si falta o no coincide). */
  async createParty(partyKey?: string): Promise<{ code: string; hostKey: string }> {
    const res = await fetch('/api/parties', { method: 'POST', headers: partyKey ? { 'x-party-key': partyKey } : {} });
    if (res.status === 401) throw new Error('need_key');
    if (!res.ok) throw new Error('No se pudo crear la fiesta');
    return res.json();
  },
  async view(code: string, deviceId: string | null): Promise<PartyView | null> {
    const res = await fetch(`/api/parties/${code}${deviceId ? `?device=${encodeURIComponent(deviceId)}` : ''}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('network');
    return (await res.json()).view;
  },
  action(code: string, action: PartyAction, creds: { hostKey?: string | null; deviceId?: string | null }) {
    return call(`/api/parties/${code}/actions`, { action, hostKey: creds.hostKey ?? undefined, deviceId: creds.deviceId ?? undefined });
  },
  addSong(code: string, body: { participantId: string; deviceId: string; link?: string; videoId?: string; dedication?: string; partnerId?: string }) {
    return call(`/api/parties/${code}/songs`, body);
  },
  async revalidate(code: string, hostKey: string): Promise<void> {
    await fetch(`/api/parties/${code}/revalidate`, { method: 'POST', body: JSON.stringify({ hostKey }) }).catch(() => {});
  },
  async searchCatalog(q: string): Promise<CatalogEntry[]> {
    const res = await fetch(`/api/catalog?q=${encodeURIComponent(q)}`);
    return res.ok ? (await res.json()).results : [];
  },
};

export const ERROR_TEXT: Record<string, string> = {
  bad_link: 'Eso no parece un link de YouTube. En YouTube toca Compartir → Copiar enlace.',
  not_embeddable: 'El dueño de ese video no deja ponerlo fuera de YouTube. Busca otra versión karaoke de la misma canción.',
  not_found: 'Ese video no existe',
  queue_full: 'Ya tienes 10 canciones',
  duplicate: 'Ya tienes esa canción',
  network: 'No pudimos revisar el video, intenta de nuevo',
  forbidden: 'No tienes permiso para hacer eso',
  too_many: 'La fiesta ya está llena',
  invalid: 'Algo no salió bien, intenta de nuevo',
  stale: 'La fiesta cambió, intenta de nuevo',
  ended: 'La fiesta ya terminó',
};
