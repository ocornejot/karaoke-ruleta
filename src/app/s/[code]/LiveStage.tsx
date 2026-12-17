'use client';

import { singers } from '@/lib/party/duet';
import type { PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';
import { ReactionBar } from './ReactionBar';
import { StarRating } from './StarRating';

/** Lo que pasa en el escenario: reacciones y estrellas para quien está cantando. */
export function LiveStage({ view, act, quiet }: { view: PartyView; act: (a: PartyAction) => Promise<boolean>; quiet: (a: PartyAction) => void }) {
  const turn = view.turn;
  if (!turn || !['singing', 'celebrating'].includes(view.status)) return null;
  const itsMe = view.mine.includes(turn.participantId);
  const canRate = view.settings.ratingsEnabled && !itsMe;
  if (view.status === 'celebrating' && !canRate) return null;

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-pink/25 to-cyan/10 p-4">
      <p className="text-center text-sm text-muted">
        {view.status === 'singing' ? '🎤 Está cantando' : '👏 Acaba de cantar'} <b className="text-ink">{singers(turn)}</b>
      </p>
      {view.status === 'singing' && <ReactionBar onSend={(emojis) => quiet({ type: 'react', turnId: turn.id, emojis })} />}
      {canRate && (
        <div>
          <p className="mb-1 text-center text-xs uppercase tracking-wider text-muted">Califícalo</p>
          <StarRating value={turn.myRating} onRate={(stars) => void act({ type: 'rate', turnId: turn.id, stars })} />
        </div>
      )}
    </section>
  );
}
