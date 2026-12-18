'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ERROR_TEXT } from '@/lib/client/api';
import { thumb } from '@/lib/client/thumb';
import { parseYouTubeId } from '@/lib/youtube/parse';
import type { CatalogEntry } from '@/lib/server/store';
import type { Taken } from '@/lib/party/taken';
import { backClearsLink, flow, START, type Flow, type FlowEvent } from '@/lib/client/pickerFlow';

type AddInput = { link?: string; videoId?: string; dedication?: string; partnerId?: string };

/** La canción elegida, del catálogo o de un link pegado, antes de apartarla. */
type Picked = { videoId: string; title?: string };

type Saved = { f: Flow; q: string; link: string; picked: Picked | null };

/** Si el cel recarga la página al regresar de YouTube (pasa en iPhone), se sigue donde iba. */
function load(key: string): Saved | null {
  try {
    const raw = typeof window !== 'undefined' ? sessionStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

/**
 * Apartar canción paso a paso, una pantalla a la vez y con botones grandes,
 * para que nadie se pierda: buscar → (si no está) YouTube → pegar el link → confirmar.
 */
export function SongPicker({
  full,
  onAdd,
  search,
  partners = [],
  taken,
  meId,
  forName,
}: {
  full: boolean;
  /** el admin la aparta por alguien más: "¿Es esta la canción de …?" */
  forName?: string;
  /** quién ya tiene esa canción (apartada, cantándola o ya cantada) */
  taken?: (videoId: string) => Taken | null;
  meId?: string;
  /** con quién se puede hacer dueto (los demás participantes) */
  partners?: { id: string; name: string }[];
  onAdd: (input: AddInput) => Promise<boolean>;
  /** búsqueda puesta desde fuera ("Más de este cantante"); n cambia en cada clic */
  search?: { q: string; n: number };
}) {
  const key = `picker:${meId ?? ''}`;
  const [saved] = useState(() => load(key));
  const [f, setF] = useState<Flow>(saved?.f ?? START);
  const go = (e: FlowEvent) => setF((cur) => flow(cur, e));
  const [q, setQ] = useState(saved?.q ?? '');
  const [link, setLink] = useState(saved?.link ?? '');
  const [picked, setPicked] = useState<Picked | null>(saved?.picked ?? null);
  const [results, setResults] = useState<CatalogEntry[]>([]);
  // para qué texto son los resultados: "no la tenemos" solo cuando ya terminó de buscar ese texto
  const [searchedFor, setSearchedFor] = useState('');
  const [busy, setBusy] = useState(false);
  const [dedication, setDedication] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const top = useRef<HTMLElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  // Un solo temporizador para el "¡Listo!": si aparta otra rápido, el viejo no le borra el aviso nuevo.
  const addedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(addedTimer.current), []);

  useEffect(() => {
    try {
      if (f.step === 'start') sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({ f, q, link, picked } satisfies Saved));
    } catch {
      /* modo privado: no pasa nada */
    }
  }, [key, f, q, link, picked]);

  // "Más de este cantante": abre la búsqueda ya escrita.
  useEffect(() => {
    if (!search) return;
    const t = setTimeout(() => {
      setQ(search.q);
      setF(flow(START, { type: 'open' }));
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
    return () => clearTimeout(t);
  }, [search]);

  // Al regresar de YouTube a la app, pasa solo a "pega el link".
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setF((cur) => flow(cur, { type: 'cameBack' }));
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      setResults(q.trim().length >= 2 ? await api.searchCatalog(q) : []);
      setSearchedFor(q);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const linkId = link.trim() ? parseYouTubeId(link) : null;
  const badLink = link.trim().length > 0 && !linkId;

  // Con un link válido pegado, pasa sola a confirmar.
  useEffect(() => {
    if (linkId && f.step === 'paste') {
      const t = setTimeout(() => setF((cur) => flow(cur, { type: 'gotLink' })), 350);
      return () => clearTimeout(t);
    }
  }, [linkId, f.step]);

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
  const blocked = f.via === 'youtube' && info?.blocked ? (ERROR_TEXT[info.blocked] ?? ERROR_TEXT.invalid) : null;

  const song: (Picked & { link?: string }) | null =
    f.via === 'youtube' ? (linkId ? { videoId: linkId, link: link.trim(), title: info?.title } : null) : picked;
  const dup = song ? (taken?.(song.videoId) ?? null) : null;

  function back() {
    // Si no se borra, el mismo link (p. ej. uno bloqueado) la regresa sola a confirmar.
    if (backClearsLink(f)) setLink('');
    go({ type: 'back' });
  }

  function reset() {
    setF(START);
    setLink('');
    setQ('');
    setPicked(null);
    setDedication('');
    setPartnerId('');
  }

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
      reset();
      setJustAdded(true);
      clearTimeout(addedTimer.current);
      addedTimer.current = setTimeout(() => setJustAdded(false), 4000);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
    } catch {
      /* el navegador no dio permiso: que lo pegue a mano en la cajita */
    }
  }

  // Leer el portapapeles solo se puede en https (en la red local http no): ahí se pega a mano.
  const [canPaste] = useState(() => typeof window !== 'undefined' && window.isSecureContext && !!navigator.clipboard?.readText);

  const term = q.trim();
  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(term ? `${term} karaoke` : 'karaoke')}`;

  if (f.step === 'start') {
    return (
      <section ref={top} className="flex flex-col gap-3">
        {justAdded && <p className="pop-in rounded-2xl bg-cyan/15 px-4 py-3 text-center font-semibold text-cyan">✅ ¡Listo! Tu canción ya quedó apartada</p>}
        {full ? (
          <p className="rounded-2xl bg-amber/15 px-4 py-3 text-center text-amber">Ya tienes 10 canciones. Cuando cantes una se libera un lugar.</p>
        ) : (
          <button className="btn-primary w-full py-5 font-display text-2xl" onClick={() => go({ type: 'open' })}>
            🎤 {justAdded ? 'Agregar otra canción' : 'Agregar una canción'}
          </button>
        )}
      </section>
    );
  }

  return (
    <section ref={top} className="flex flex-col gap-5 panel p-5">
      <header className="flex items-center gap-3">
        <button className="btn-ghost shrink-0 px-3 py-2 text-sm" onClick={back} aria-label="Atrás">
          ← Atrás
        </button>
        {f.progress && (
          <div className="flex flex-1 items-center justify-end gap-2">
            <span className="text-sm text-muted">
              Paso {f.progress.n} de {f.progress.of}
            </span>
            <span className="flex gap-1">
              {Array.from({ length: f.progress.of }, (_, i) => (
                <span key={i} className={`h-2 w-5 rounded-full ${i < f.progress!.n ? 'bg-pink' : 'bg-white/15'}`} />
              ))}
            </span>
          </div>
        )}
      </header>

      {f.step === 'search' && (
        <>
          <h2 className="font-display text-2xl font-bold leading-tight">¿Qué canción quieres cantar?</h2>
          <div className="relative">
            <input
              ref={searchBox}
              autoFocus
              className="field w-full pr-14 text-lg [&::-webkit-search-cancel-button]:hidden"
              type="search"
              placeholder="Escribe la canción o el artista"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button
                type="button"
                aria-label="Borrar lo escrito"
                className="absolute right-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-xl font-bold leading-none text-ink active:bg-white/25"
                onClick={() => {
                  setQ('');
                  searchBox.current?.focus();
                }}
              >
                ×
              </button>
            )}
          </div>
          {results.length > 0 && (
            <>
              <p className="-mb-2 text-sm text-muted">Toca la que quieres:</p>
              <ul className="flex flex-col gap-2">
                {results.map((r) => {
                  const t = taken?.(r.videoId);
                  return (
                    <li key={r.videoId}>
                      <button
                        className="flex w-full items-center gap-3 rounded-2xl bg-white/5 p-2 text-left ring-1 ring-white/10 active:bg-pink/20"
                        onClick={() => {
                          setPicked({ videoId: r.videoId, title: r.title });
                          go({ type: 'pickCatalog' });
                        }}
                      >
                        <img src={thumb(r.videoId)} alt="" className="h-14 w-[99px] shrink-0 rounded-lg object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-semibold leading-snug">{r.title}</span>
                          {t && <span className="mt-0.5 block truncate text-xs font-semibold text-amber">{takenShort(t, meId)}</span>}
                        </span>
                        <span className="shrink-0 text-2xl text-pink">›</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {term.length >= 2 && results.length === 0 && searchedFor === q && <p className="text-muted">Aquí no la tenemos todavía. Búscala en YouTube 👇</p>}
          <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
            <p className="text-sm text-muted">{results.length > 0 ? '¿No sale la que quieres?' : '¿No la encuentras?'}</p>
            <button className="btn-ghost w-full py-4 text-lg" onClick={() => go({ type: 'toYoutube' })}>
              <span className="text-[#ff4e45]">▶</span> Buscarla en YouTube
            </button>
          </div>
        </>
      )}

      {f.step === 'youtube' && (
        <>
          <h2 className="font-display text-2xl font-bold leading-tight">Búscala en YouTube</h2>
          <ol className="flex flex-col gap-3 text-[1.05rem] leading-snug">
            <Howto n={1}>Toca el botón rojo de abajo.</Howto>
            <Howto n={2}>
              Elige un video que diga <b className="text-ink">karaoke</b>.
            </Howto>
            <Howto n={3}>
              Toca <Chip>↪ Compartir</Chip> y luego <Chip>🔗 Copiar enlace</Chip>
            </Howto>
            <Howto n={4}>Regresa aquí y pégalo.</Howto>
          </ol>
          <a
            className="btn-primary w-full bg-[#ff2a1f] py-5 text-xl text-white"
            href={youtubeUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => go({ type: 'openedYoutube' })}
          >
            ▶ Abrir YouTube{term ? ` (“${term}”)` : ''}
          </a>
          <button className="btn-ghost w-full" onClick={() => go({ type: 'toPaste' })}>
            Ya copié el link →
          </button>
        </>
      )}

      {f.step === 'paste' && (
        <>
          <h2 className="font-display text-2xl font-bold leading-tight">Pega aquí el link del video</h2>
          <div className={`flex flex-col gap-3 rounded-3xl border-2 border-dashed p-4 ${badLink ? 'border-pink' : linkId ? 'border-cyan' : 'border-pink/50'}`}>
            {canPaste && (
              <>
                <button className="btn-primary w-full py-5 text-xl" onClick={pasteFromClipboard}>
                  📋 Pegar el link
                </button>
                <p className="text-center text-sm text-muted">Si no se pega solo, mantén el dedo en la cajita y elige “Pegar”:</p>
              </>
            )}
            {!canPaste && <p className="text-center text-[1.05rem] font-semibold">👇 Mantén el dedo en la cajita y elige “Pegar”</p>}
            <div className="flex gap-2">
              <input
                className={`field min-w-0 flex-1 ${canPaste ? '' : 'py-5 text-lg'} ${badLink ? 'ring-2 ring-pink' : ''}`}
                placeholder="Aquí va el link (https://youtu.be/…)"
                inputMode="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              {link && (
                <button type="button" className="btn-ghost shrink-0 px-4" onClick={() => setLink('')} aria-label="Borrar link">
                  ✕
                </button>
              )}
            </div>
            {linkId && <p className="text-center font-semibold text-cyan">✓ ¡Listo! Revisando el video…</p>}
          </div>
          {badLink && (
            <p className="rounded-2xl bg-pink/15 px-4 py-3 text-sm font-semibold text-pink">
              Eso no es un link de YouTube. En YouTube toca <b>Compartir</b> → <b>Copiar enlace</b> y vuelve a pegarlo aquí.
            </p>
          )}
          <button className="btn-ghost w-full" onClick={back}>
            ← Volver a las instrucciones
          </button>
        </>
      )}

      {f.step === 'confirm' && song && (
        <>
          <h2 className="font-display text-2xl font-bold leading-tight">{forName ? `¿Es esta la canción de ${forName}?` : '¿Es esta tu canción?'}</h2>
          <div className="flex flex-col gap-3 rounded-3xl bg-stage/60 p-3 ring-1 ring-pink/40">
            <img src={thumb(song.videoId)} alt="" className="aspect-video w-full rounded-2xl object-cover" />
            <p className="line-clamp-3 px-1 text-lg font-semibold leading-snug">{song.title ?? (song.link && !info ? 'Revisando el video…' : 'Video de YouTube')}</p>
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

          <button className="btn-primary w-full py-5 text-xl" disabled={busy || full || !!blocked} onClick={add}>
            {busy ? 'Apartando…' : '🎤 Sí, apartar esta canción'}
          </button>
          <button className="btn-ghost w-full" onClick={back}>
            {f.via === 'youtube' ? 'No, pegar otro link' : 'No, elegir otra'}
          </button>
        </>
      )}
      {f.step === 'confirm' && !song && (
        <button className="btn-ghost w-full" onClick={back}>
          ← Volver
        </button>
      )}
    </section>
  );
}

function Howto({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-pink/15 font-display font-extrabold text-pink">{n}</span>
      <span className="pt-1">{children}</span>
    </li>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="mx-0.5 inline-block whitespace-nowrap rounded-full bg-white/15 px-2.5 py-0.5 text-[0.95rem] font-semibold text-ink">{children}</span>;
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
