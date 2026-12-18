'use client';

import { historyWithCurrent, tops } from '@/lib/party/tops';
import type { PartyView } from '@/lib/party/view';

const MEDALS = ['🥇', '🥈', '🥉'];

export function TopTab({ view }: { view: PartyView }) {
  const t = tops(historyWithCurrent(view), view.settings.ratingsEnabled);
  if (t.sungCount.length === 0) return <p className="text-center text-muted">Todavía nadie ha cantado. ¡El top aparece después de la primera canción! 🎤</p>;
  return (
    <div className="flex flex-col gap-4">
      <section className="panel p-4">
        <h2 className="mb-2 font-display text-xl font-bold">🔥 Los más aplaudidos</h2>
        {t.topPeople.length === 0 ? (
          <p className="text-muted">Todavía nadie tiene reacciones. ¡Mándalas mientras cantan!</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {t.topPeople.map((p, i) => (
              <li key={p.name} className="text-lg">
                {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">· {p.reactions} reacciones</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      {t.topSongs.length > 0 && (
        <section className="panel p-4">
          <h2 className="mb-2 font-display text-xl font-bold">🎶 Canciones con más reacciones</h2>
          <ol className="flex flex-col gap-2">
            {t.topSongs.map((p, i) => (
              <li key={p.turnId}>
                {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">«{p.title}» · {p.reactions}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {t.topFans.length > 0 && (
        <section className="panel p-4">
          <h2 className="mb-2 font-display text-xl font-bold">📣 Los más porristas</h2>
          <ol className="flex flex-col gap-1">
            {t.topFans.map((p, i) => (
              <li key={p.name} className="text-lg">
                {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">· mandó {p.reactions} {p.reactions === 1 ? 'reacción' : 'reacciones'}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {t.bestRated && (
        <section className="panel p-4">
          <h2 className="mb-1 font-display text-xl font-bold">⭐ Mejor calificada</h2>
          <p>
            <b>{t.bestRated.name}</b>{' '}
            <span className="text-muted">
              «{t.bestRated.title}» · ★ {t.bestRated.avg.toFixed(1)} ({t.bestRated.ratingCount} votos)
            </span>
          </p>
        </section>
      )}
      <section className="panel p-4">
        <h2 className="mb-2 font-display text-xl font-bold">🎤 Canciones cantadas</h2>
        <ul className="flex flex-col gap-1">
          {t.sungCount.map((p) => (
            <li key={p.name} className="flex justify-between text-lg">
              <span>{p.name}</span> <span className="text-muted">{p.count}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
