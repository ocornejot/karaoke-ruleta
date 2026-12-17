'use client';

import { upNext } from '@/lib/party/upNext';
import type { PartyView } from '@/lib/party/view';

/** "Canciones apartadas": revuelto y con todos, para no adelantar a la ruleta. */
export function UpNext({ view, max = 8 }: { view: PartyView; max?: number }) {
  const active = view.turn && ['spinning', 'countdown', 'singing'].includes(view.status) ? view.turn.participantId : undefined;
  const items = upNext(view, `${view.round}|${view.sungThisRound.length}`, active).slice(0, max);
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <p className="font-display text-lg font-bold text-amber/90">🎵 Canciones apartadas</p>
      <ul className="flex flex-col gap-1 text-xl">
        {items.map((i) => (
          <li key={i.participantId} className="truncate">
            <b className="text-cyan">{i.name}</b> <span className="text-muted">— {i.title}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
