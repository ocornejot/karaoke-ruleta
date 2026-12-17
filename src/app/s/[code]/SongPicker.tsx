'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client/api';
import type { CatalogEntry } from '@/lib/server/store';

type AddInput = { link?: string; videoId?: string; dedication?: string; partnerId?: string };

export function SongPicker({
  full,
  onAdd,
  search,
  partners = [],
}: {
  full: boolean;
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
  const [busy, setBusy] = useState(false);
  const [dedication, setDedication] = useState('');
  const [partnerId, setPartnerId] = useState('');

  useEffect(() => {
    const t = setTimeout(async () => setResults(q.trim().length >= 2 ? await api.searchCatalog(q) : []), 250);
    return () => clearTimeout(t);
  }, [q]);

  async function add(input: AddInput) {
    setBusy(true);
    const ok = await onAdd({ ...input, dedication: dedication.trim() || undefined, partnerId: partners.some((p) => p.id === partnerId) ? partnerId : undefined });
    setBusy(false);
    if (ok) {
      setLink('');
      setQ('');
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

  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q.trim())}+karaoke`;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-bold">Apartar canción</h2>
      {full && <p className="rounded-xl bg-amber/15 px-3 py-2 text-sm text-amber">Ya tienes 10 canciones. Cuando cantes una se libera un lugar.</p>}
      <input ref={box} className="field" type="search" placeholder="Busca canción o artista" value={q} onChange={(e) => setQ(e.target.value)} />
      <input
        className="field text-sm"
        placeholder="🎁 Dedicada a… (opcional)"
        maxLength={60}
        value={dedication}
        onChange={(e) => setDedication(e.target.value)}
      />
      {partners.length > 0 && (
        <select className="field text-sm" value={partnerId} onChange={(e) => setPartnerId(e.target.value)} aria-label="Dueto con">
          <option value="">🎤 Sola/solo (sin dueto)</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              🤝 Dueto con {p.name}
            </option>
          ))}
        </select>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-2">
          {results.map((r) => (
            <li key={r.videoId} className="flex items-center gap-3 rounded-2xl bg-card p-2">
              <Image src={r.thumbnail} alt="" width={96} height={54} unoptimized className="h-[54px] w-24 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold leading-snug">{r.title}</p>
                <p className="truncate text-xs text-muted">{r.channel}</p>
              </div>
              <button className="btn-primary shrink-0 px-3 py-2 text-sm" disabled={busy || full} onClick={() => add({ videoId: r.videoId })}>
                Apartar
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-muted">No está en el catálogo todavía.</p>}

      <div className="flex flex-col gap-3 rounded-3xl border border-white/10 p-4">
        <p className="font-semibold">¿No la encuentras?</p>
        <ol className="list-decimal pl-5 text-sm text-muted">
          <li>Ábrela en YouTube y copia el link del video (Compartir → Copiar enlace).</li>
          <li>Regresa aquí y pégalo.</li>
        </ol>
        <a className="btn-ghost" href={youtubeUrl} target="_blank" rel="noreferrer">
          ▶ Abrir YouTube {q.trim() ? `“${q.trim()} karaoke”` : ''}
        </a>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (link.trim()) add({ link });
          }}
        >
          <input className="field min-w-0 flex-1" placeholder="Pega aquí el link" value={link} onChange={(e) => setLink(e.target.value)} />
          {link.trim() ? (
            <button className="btn-primary shrink-0" disabled={busy || full}>
              {busy ? '…' : 'Agregar'}
            </button>
          ) : (
            <button type="button" className="btn-ghost shrink-0" onClick={pasteFromClipboard}>
              Pegar
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
