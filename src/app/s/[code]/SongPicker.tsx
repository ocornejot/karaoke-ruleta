'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ERROR_TEXT } from '@/lib/client/api';
import { thumb } from '@/lib/client/thumb';
import { parseYouTubeId } from '@/lib/youtube/parse';
import type { CatalogEntry } from '@/lib/server/store';
import type { Taken } from '@/lib/party/taken';

type AddInput = { link?: string; videoId?: string; dedication?: string; partnerId?: string };

/** La canción elegida, del catálogo o de un link pegado, antes de apartarla. */
type Picked = { videoId: string; title?: string; link?: string };

/**
 * Apartar canción en tres pasos claros: buscar en el catálogo → si no está, YouTube → pegar el link.
 * Lo elegido se ve en una tarjeta, y lo opcional (dedicatoria, dueto) va plegado.
 */
export function SongPicker({
  full,
  onAdd,
  search,
  partners = [],
  taken,
  meId,
}: {
  full: boolean;
  /** quién ya tiene esa canción (apartada, cantándola o ya cantada) */
  taken?: (videoId: string) => Taken | null;
  meId?: string;
  /** con quién se puede hacer dueto (los demás participantes) */
  partners?: { id: string; name: string }[];
  onAdd: (input: AddInput) => Promise<boolean>;
  /** búsqueda puesta desde fuera ("Más de este cantante"); n cambia en cada clic */
  search?: { q: string; n: number };
}) {
  const [q, setQ] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!search) return;
    const t = setTimeout(() => {
      setQ(search.q);
      box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
    return () => clearTimeout(t);
  }, [search]);
  const [results, setResults] = useState<CatalogEntry[]>([]);
  const [link, setLink] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [dedication, setDedication] = useState('');
  const [partnerId, setPartnerId] = useState('');

  useEffect(() => {
    const t = setTimeout(async () => setResults(q.trim().length >= 2 ? await api.searchCatalog(q) : []), 250);
    return () => clearTimeout(t);
  }, [q]);

  const linkId = link.trim() ? parseYouTubeId(link) : null;
  const badLink = link.trim().length > 0 && !linkId;

  // Al pegar un link: trae el título y avisa de una vez si YouTube no deja ponerlo aquí.
  const [checked, setChecked] = useState<{ id: string; title?: string; blocked?: string } | null>(null);
  useEffect(() => {
    if (!linkId) return;
    let alive = true;
    fetch(`/api/video?id=${linkId}`)
      .then((r) => r.json())
      .then((c: { ok: boolean; title?: string; reason?: string }) => {
        if (!alive) return;
        setChecked(c.ok ? { id: linkId, title: c.title } : { id: linkId, blocked: c.reason === 'network' ? undefined : c.reason });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [linkId]);
  const info = checked?.id === linkId ? checked : null;
  const blocked = info?.blocked ? (ERROR_TEXT[info.blocked] ?? ERROR_TEXT.invalid) : null;

  // Un link válido pegado gana sobre lo elegido del catálogo.
  const song: Picked | null = linkId ? { videoId: linkId, link: link.trim(), title: info?.title } : picked;

  async function add() {
    if (!song) return;
    setBusy(true);
    const ok = await onAdd({
      ...(song.link ? { link: song.link } : { videoId: song.videoId }),
      dedication: dedication.trim() || undefined,
      partnerId: partners.some((p) => p.id === partnerId) ? partnerId : undefined,
    });
    setBusy(false);
    if (ok) {
      setLink('');
      setQ('');
      setPicked(null);
      setDedication('');
      setPartnerId('');
    }
  }

  async function pasteFromClipboard() {
    try {
      setLink(await navigator.clipboard.readText());
    } catch {
      /* el navegador no dio permiso: el usuario pega a mano */
    }
  }

  const dup = song ? (taken?.(song.videoId) ?? null) : null;

  const term = q.trim();
  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(term)}+karaoke`;

  return (
    <section className="flex flex-col gap-5 rounded-[1.75rem] bg-card/70 p-5 ring-1 ring-white/10">
      <h2 className="font-display text-2xl font-bold">Apartar canción</h2>
      {full && <p className="rounded-xl bg-amber/15 px-3 py-2 text-sm text-amber">Ya tienes 10 canciones. Cuando cantes una se libera un lugar.</p>}

      <Step n={1} title="Búscala aquí">
        <input ref={box} className="field" type="search" placeholder="Canción o artista" value={q} onChange={(e) => setQ(e.target.value)} />
        {results.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {results.map((r) => {
              const on = !linkId && picked?.videoId === r.videoId;
              return (
                <li key={r.videoId}>
                  <button
                    className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition ${on ? 'bg-pink/20 ring-2 ring-pink' : 'bg-white/5 active:bg-white/10'}`}
                    onClick={() => {
                      setLink('');
                      setPicked(on ? null : { videoId: r.videoId, title: r.title });
                    }}
                  >
                    <img src={thumb(r.videoId)} alt="" className="h-12 w-[85px] shrink-0 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug">{r.title}</span>
                      {(() => {
                        const t = taken?.(r.videoId);
                        return t ? <span className="mt-0.5 block truncate text-xs font-semibold text-amber">{takenShort(t, meId)}</span> : null;
                      })()}
                    </span>
                    <span className={`shrink-0 text-xl ${on ? 'text-pink' : 'text-muted'}`}>{on ? '✓' : '＋'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {term.length >= 2 && results.length === 0 && <p className="text-sm text-muted">Todavía no está aquí. Sigue al paso 2.</p>}
      </Step>

      <Step n={2} title="¿No está? Búscala en YouTube">
        <a className="btn-ghost w-full justify-start overflow-hidden text-left" href={youtubeUrl} target="_blank" rel="noreferrer">
          <span className="text-lg text-[#ff4e45]">▶</span>
          <span className="min-w-0 truncate">{term ? `Buscar “${term} karaoke”` : 'Abrir YouTube'}</span>
        </a>
        <p className="text-sm text-muted">
          Elige una versión karaoke, toca <b className="text-ink">Compartir</b> y luego <b className="text-ink">Copiar enlace</b>.
        </p>
      </Step>

      <Step n={3} title="Pega el link aquí">
        <div className="flex gap-2">
          <input
            className={`field min-w-0 flex-1 ${badLink ? 'ring-2 ring-pink' : ''}`}
            placeholder="https://youtu.be/…"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          {link ? (
            <button type="button" className="btn-ghost shrink-0 px-4" onClick={() => setLink('')} aria-label="Borrar link">
              ✕
            </button>
          ) : (
            <button type="button" className="btn-ghost shrink-0" onClick={pasteFromClipboard}>
              Pegar
            </button>
          )}
        </div>
        {badLink && <p className="text-sm text-pink">Eso no parece un link de YouTube. En YouTube toca Compartir → Copiar enlace.</p>}
      </Step>

      {song && (
        <div className="pop-in flex flex-col gap-4 rounded-3xl bg-stage/60 p-4 ring-1 ring-pink/40">
          <div className="flex items-center gap-3">
            <img src={thumb(song.videoId)} alt="" className="h-16 w-[114px] shrink-0 rounded-xl object-cover" />
            <div className="min-w-0">
              <p className="text-xs text-muted">Tu canción</p>
              <p className="line-clamp-2 font-semibold leading-snug">{song.title ?? (song.link && !info ? 'Revisando el video…' : 'Video de YouTube')}</p>
            </div>
          </div>

          {dup && !blocked && <p className="rounded-2xl bg-amber/15 px-4 py-3 text-sm font-semibold text-amber">{takenLong(dup, meId)}</p>}
          {blocked && <p className="rounded-2xl bg-pink/15 px-4 py-3 text-sm font-semibold text-pink">{blocked}</p>}

          <details className="group rounded-2xl bg-white/5 px-4 py-3">
            <summary className="cursor-pointer list-none text-sm font-semibold text-muted [&::-webkit-details-marker]:hidden">
              <span className="mr-1 inline-block transition group-open:rotate-90">›</span>
              Dedicatoria o dueto <span className="font-normal">(opcional)</span>
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <input
                className="field text-sm"
                placeholder="🎁 Dedicada a… (ej. para mi mamá)"
                maxLength={60}
                value={dedication}
                onChange={(e) => setDedication(e.target.value)}
              />
              {partners.length > 0 && (
                <select className="field text-sm" value={partnerId} onChange={(e) => setPartnerId(e.target.value)} aria-label="Dueto con">
                  <option value="">🎤 La canto sola/solo</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      🤝 A dueto con {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </details>

          <button className="btn-primary w-full py-4 text-lg" disabled={busy || full || !!blocked} onClick={add}>
            {busy ? 'Revisando el video…' : '🎤 Apartar esta canción'}
          </button>
        </div>
      )}
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-pink/15 font-display text-base font-extrabold text-pink">{n}</span>
      <h3 className="self-center font-semibold">{title}</h3>
      <div className="col-start-2 flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function takenShort(t: Taken, meId?: string): string {
  const who = t.participantId === meId ? 'Tú' : t.name;
  if (t.when === 'now') return `🎤 ${who} la está cantando`;
  if (t.when === 'queued') return t.participantId === meId ? '👀 Ya la tienes apartada' : `👀 Ya la apartó ${who}`;
  return t.participantId === meId ? '✓ Ya la cantaste hoy' : `✓ Ya la cantó ${who} hoy`;
}

function takenLong(t: Taken, meId?: string): string {
  if (t.participantId === meId) {
    if (t.when === 'queued') return '👀 Ya la tienes apartada. ¿Seguro que la quieres dos veces?';
    if (t.when === 'now') return '🎤 ¡La estás cantando ahorita!';
    return '✓ Ya la cantaste hoy. Puedes repetirla, o anímate con otra.';
  }
  if (t.when === 'queued') return `👀 Esa ya la apartó ${t.name}. Puedes apartarla igual, o mejor busca otra (o hagan dueto 🤝).`;
  if (t.when === 'now') return `🎤 ${t.name} la está cantando ahorita. Mejor busca otra.`;
  return `✓ Esa ya la cantó ${t.name} hoy. Puedes repetirla, o busca otra.`;
}
