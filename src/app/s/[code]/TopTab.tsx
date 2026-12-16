'use client';

import { tops } from '@/lib/party/tops';
import type { PartyView } from '@/lib/party/view';

const MEDALS = ['🥇', '🥈', '🥉'];

export function TopTab({ view }: { view: PartyView }) {
  const t = tops(view.history, view.settings.ratingsEnabled);
  if (t.mostSung.length === 0) return <p className="text-center text-muted">Todavía nadie ha cantado. ¡El top aparece después de la primera canción! 🎤</p>;
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-card p-4">
        <h2 className="mb-2 font-display text-xl font-bold">🎤 Quién ha cantado más</h2>
        <ol className="flex flex-col gap-1">
          {t.mostSung.map((p, i) => (
            <li key={p.name} className="text-lg">
              {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">· {p.count}</span>
            </li>
          ))}
        </ol>
      </section>
      {t.mostReacted && (
        <section className="rounded-3xl bg-card p-4">
          <h2 className="mb-1 font-display text-xl font-bold">🔥 Más reacciones</h2>
          <p>
            <b>{t.mostReacted.name}</b> <span className="text-muted">con «{t.mostReacted.title}» · {t.mostReacted.reactions} reacciones</span>
          </p>
        </section>
      )}
      {t.bestRated && (
        <section className="rounded-3xl bg-card p-4">
          <h2 className="mb-1 font-display text-xl font-bold">⭐ Mejor calificada</h2>
          <p>
            <b>{t.bestRated.name}</b>{' '}
            <span className="text-muted">
              «{t.bestRated.title}» · ★ {t.bestRated.avg.toFixed(1)} ({t.bestRated.ratingCount} votos)
            </span>
          </p>
        </section>
      )}
    </div>
  );
}
