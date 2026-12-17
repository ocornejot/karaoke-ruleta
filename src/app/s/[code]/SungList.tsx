'use client';

import { useEffect, useState } from 'react';
import type { PartyView } from '@/lib/party/view';

type Answer = { artist: string } | { choices: string[] };

const cache = new Map<string, Promise<Answer>>();
function findArtist(title: string): Promise<Answer> {
  let p = cache.get(title);
  if (!p) {
    p = fetch(`/api/artist?title=${encodeURIComponent(title)}`)
      .then((r) => r.json() as Promise<Answer>)
      .catch(() => ({ choices: [] }));
    cache.set(title, p);
  }
  return p;
}

function ArtistButton({ title, onSearch }: { title: string; onSearch: (q: string) => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  useEffect(() => {
    let alive = true;
    findArtist(title).then((a) => alive && setAnswer(a));
    return () => {
      alive = false;
    };
  }, [title]);

  if (!answer) return <p className="text-xs text-muted">Buscando cantante…</p>;
  if ('artist' in answer && answer.artist) {
    return (
      <button className="btn-ghost w-full px-3 py-2 text-xs" onClick={() => onSearch(answer.artist)}>
        🔎 Más de <b>{answer.artist}</b>
      </button>
    );
  }
  const choices = 'choices' in answer ? answer.choices : [];
  if (choices.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-muted">🔎 ¿Más de quién?</p>
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <button key={c} className="btn-ghost px-3 py-2 text-xs" onClick={() => onSearch(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "Ya cantaste": lo que esta persona ya cantó, con atajo para buscar más del mismo cantante. */
export function SungList({ view, participantId, onSearch }: { view: PartyView; participantId: string; onSearch: (q: string) => void }) {
  const sung = view.history.filter((h) => h.participantId === participantId && !h.skipped);
  if (sung.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-bold">✅ Ya cantaste</h2>
      <ul className="flex flex-col gap-2">
        {sung.map((h) => (
          <li key={h.turnId} className="flex flex-col gap-2 rounded-2xl bg-white/5 p-3">
            <div>
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{h.title}</p>
              <p className="text-xs text-muted">
                {h.reactions > 0 && `🔥 ${h.reactions} `}
                {h.ratingCount > 0 && `★ ${(h.ratingSum / h.ratingCount).toFixed(1)}`}
              </p>
            </div>
            <ArtistButton title={h.title} onSearch={onSearch} />
          </li>
        ))}
      </ul>
    </section>
  );
}
