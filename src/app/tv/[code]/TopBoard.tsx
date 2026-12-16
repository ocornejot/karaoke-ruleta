'use client';

import { tops } from '@/lib/party/tops';
import type { PartyView } from '@/lib/party/view';

const MEDALS = ['🥇', '🥈', '🥉'];

export function TopBoard({ view }: { view: PartyView }) {
  const t = tops(view.history, view.settings.ratingsEnabled);
  if (t.mostSung.length === 0 && !t.mostReacted && !t.bestRated) return null;
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-white/5 p-6">
      <p className="text-sm uppercase tracking-wider text-muted">🏆 Top de la noche</p>
      {t.mostSung.length > 0 && (
        <div>
          <p className="text-muted">Quién ha cantado más</p>
          <ul className="text-2xl">
            {t.mostSung.map((p, i) => (
              <li key={p.name}>
                {MEDALS[i]} <b>{p.name}</b> <span className="text-muted">· {p.count} 🎤</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {t.mostReacted && (
        <p className="text-xl">
          🔥 Más reacciones: <b>{t.mostReacted.name}</b> <span className="text-muted">con «{t.mostReacted.title}» · {t.mostReacted.reactions}</span>
        </p>
      )}
      {t.bestRated && (
        <p className="text-xl">
          ⭐ Mejor calificada: <b>{t.bestRated.name}</b>{' '}
          <span className="text-muted">
            «{t.bestRated.title}» · ★ {t.bestRated.avg.toFixed(1)}
          </span>
        </p>
      )}
    </section>
  );
}
