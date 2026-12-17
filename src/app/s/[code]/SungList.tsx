'use client';

import { artistFromTitle } from '@/lib/client/artist';
import type { PartyView } from '@/lib/party/view';

/** "Ya cantaste": lo que esta persona ya cantó, con atajo para buscar más del mismo cantante. */
export function SungList({ view, participantId, onSearch }: { view: PartyView; participantId: string; onSearch: (q: string) => void }) {
  const sung = view.history.filter((h) => h.participantId === participantId && !h.skipped);
  if (sung.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-bold">✅ Ya cantaste</h2>
      <ul className="flex flex-col gap-2">
        {sung.map((h) => {
          const artist = artistFromTitle(h.title);
          return (
            <li key={h.turnId} className="flex items-center gap-2 rounded-2xl bg-white/5 p-3">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold leading-snug">{h.title}</p>
                <p className="text-xs text-muted">
                  {h.reactions > 0 && `🔥 ${h.reactions} `}
                  {h.ratingCount > 0 && `★ ${(h.ratingSum / h.ratingCount).toFixed(1)}`}
                </p>
              </div>
              {artist && (
                <button className="btn-ghost shrink-0 px-3 py-2 text-xs" onClick={() => onSearch(artist)}>
                  🔎 Más de este cantante
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
