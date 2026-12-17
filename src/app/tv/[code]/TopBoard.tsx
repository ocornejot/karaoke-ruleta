'use client';

import { tops } from '@/lib/party/tops';
import type { PartyView } from '@/lib/party/view';

const MEDALS = ['🥇', '🥈', '🥉'];

export function TopBoard({ view }: { view: PartyView }) {
  const t = tops(view.history, view.settings.ratingsEnabled);
  if (t.sungCount.length === 0) return null;
  return (
    <section className="grid grid-cols-1 gap-6 rounded-3xl bg-white/5 p-6 md:grid-cols-2">
      <div className="flex flex-col gap-4">
        {t.topPeople.length > 0 && (
          <div>
            <p className="text-sm uppercase tracking-wider text-muted">🔥 Los más aplaudidos</p>
            <ul className="text-2xl">
              {t.topPeople.map((p, i) => (
                <li key={p.name}>
                  {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">· {p.reactions} reacciones</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {t.topSongs.length > 0 && (
          <div>
            <p className="text-sm uppercase tracking-wider text-muted">🎶 Las canciones con más reacciones</p>
            <ul className="text-xl">
              {t.topSongs.map((p, i) => (
                <li key={p.turnId} className="truncate">
                  {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">«{p.title}» · {p.reactions}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {t.bestRated && (
          <p className="text-xl">
            ⭐ Mejor calificada: <b>{t.bestRated.name}</b>{' '}
            <span className="text-muted">
              «{t.bestRated.title}» · ★ {t.bestRated.avg.toFixed(1)}
            </span>
          </p>
        )}
        {t.topPeople.length === 0 && <p className="text-xl text-muted">¡Manden reacciones desde el cel para armar el top! 🔥</p>}
      </div>
      <div>
        <p className="text-sm uppercase tracking-wider text-muted">🎤 Canciones cantadas</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xl">
          {t.sungCount.map((p) => (
            <li key={p.name}>
              <b>{p.name}</b> <span className="text-muted">{p.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
