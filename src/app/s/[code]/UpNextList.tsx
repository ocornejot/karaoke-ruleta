'use client';

import { upNext } from '@/lib/party/upNext';
import type { PartyView } from '@/lib/party/view';

export function UpNextList({ view }: { view: PartyView }) {
  if (view.status === 'lobby') return null;
  const active = view.turn && ['spinning', 'countdown', 'singing'].includes(view.status) ? view.turn.participantId : undefined;
  const items = upNext(view, `${view.round}|${view.sungThisRound.length}`, active);
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-bold">🎵 Canciones apartadas</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {items.map((i) => (
          <li key={i.participantId} className="truncate rounded-xl bg-white/5 px-3 py-2">
            <b>{i.name}</b> <span className="text-muted">— {i.title}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
