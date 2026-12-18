'use client';

import { historyWithCurrent, tops } from '@/lib/party/tops';
import type { PartyView } from '@/lib/party/view';
import { iconStyle } from './danceStyle';

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * `big`: para la pantalla de espera, donde el top tiene todo el espacio y se lee desde lejos (medido en `em`).
 * `wide`: igual de grande, pero en dos columnas, para "Así va la noche" a pantalla completa.
 */
export function TopBoard({ view, big: bigProp, wide }: { view: PartyView; big?: boolean; wide?: boolean }) {
  const big = bigProp || wide;
  // En "Así va la noche" los nombres nunca se cortan: si no caben, el ajuste encoge la letra.
  const cut = wide ? 'shrink-0 whitespace-nowrap' : 'truncate';
  const t = tops(historyWithCurrent(view), view.settings.ratingsEnabled);
  if (t.sungCount.length === 0) return null;

  const s = big
    ? // En `em`: la pantalla de espera lo mete en un FitBox que ajusta el tamaño para que nunca se desborde.
      { box: 'gap-[0.9em] p-[0.9em_1em]', label: 'text-[0.6em]', first: 'text-[1.5em]', row: 'text-[1.05em]', small: 'text-[0.8em]' }
    : { box: 'gap-4 p-6', label: 'text-sm', first: 'text-3xl', row: 'text-2xl', small: 'text-xl' };
  return (
    <section className={`grid min-h-0 panel ${wide ? 'grid-cols-[repeat(2,minmax(min-content,1fr))] gap-x-[1.6em]' : big ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'} ${s.box}`}>
      <div className={`flex flex-col ${big ? 'gap-[0.9em]' : 'gap-4'}`}>
      {t.topPeople.length > 0 && (
        <div>
          <Label i={0} icon="🔥" className={s.label}>Los más aplaudidos</Label>
          <ul className="flex flex-col gap-[0.15em]">
            {t.topPeople.map((p, i) => (
              <li key={p.name} className={`flex items-baseline gap-[0.35em] ${i === 0 ? s.first : s.row}`}>
                <Icon i={i + 1}>{MEDALS[i]}</Icon>
                <b className={`min-w-0 ${cut} font-display font-extrabold ${i === 0 ? 'title-gold' : ''}`}>{p.name}</b>
                <span className="shrink-0 text-[0.65em] text-muted">· {p.reactions} 🔥</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {t.topSongs.length > 0 && (
        <div>
          <Label i={1} icon="🎶" className={s.label}>Canciones con más reacciones</Label>
          <ul className={`flex flex-col gap-[0.15em] ${s.small}`}>
            {t.topSongs.map((p, i) => (
              <li key={p.turnId} className="flex items-baseline gap-[0.35em]">
                <Icon i={i}>{MEDALS[i]}</Icon>
                <b className="shrink-0">{p.name}</b>
                <span className={`min-w-0 truncate text-muted ${wide ? 'max-w-[11em]' : ''}`}>
                  «{p.title}» · {p.reactions}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {t.bestRated && (
        <p className={s.small}>
          <Icon i={2}>⭐</Icon> Mejor calificada: <b>{t.bestRated.name}</b>{' '}
          <span className="text-muted">
            «{t.bestRated.title}» · ★ {t.bestRated.avg.toFixed(1)}
          </span>
        </p>
      )}
      {t.topPeople.length === 0 && (
        <p className={`text-muted ${s.small}`}>
          ¡Manden reacciones desde el cel para armar el top! <Icon i={0}>🔥</Icon>
        </p>
      )}
      </div>
      <div className={`flex flex-col ${big ? 'gap-[0.9em]' : 'gap-4'}`}>
      {t.topFans.length > 0 && (
        <div>
          <Label i={4} icon="📣" className={s.label}>Los más porristas</Label>
          <ul className={`flex flex-col gap-[0.15em] ${s.small}`}>
            {t.topFans.map((p, i) => (
              <li key={p.name} className="flex items-baseline gap-[0.35em]">
                <Icon i={i + 5}>{MEDALS[i]}</Icon>
                <b className={`min-w-0 ${cut}`}>{p.name}</b>
                <span className="shrink-0 text-muted">· mandó {p.reactions}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <Label i={3} icon="🎤" className={s.label}>Ya cantaron</Label>
        <ul className={`flex flex-wrap gap-x-[0.9em] gap-y-[0.1em] ${s.small}`}>
          {t.sungCount.map((p) => (
            <li key={p.name}>
              <b>{p.name}</b> <span className="text-muted">{p.count}</span>
            </li>
          ))}
        </ul>
      </div>
      </div>
    </section>
  );
}

function Icon({ i, children }: { i: number; children: React.ReactNode }) {
  return (
    <span className="dance-icon" style={iconStyle(i)}>
      {children}
    </span>
  );
}

function Label({ i, icon, className, children }: { i: number; icon: string; className: string; children: React.ReactNode }) {
  return (
    <p className={`mb-[0.4em] font-display font-bold text-amber/90 ${className}`}>
      <Icon i={i}>{icon}</Icon> {children}
    </p>
  );
}
