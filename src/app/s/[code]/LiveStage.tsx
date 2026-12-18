'use client';

import { singers } from '@/lib/party/duet';
import type { PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';
import { ReactionBar } from './ReactionBar';
import { StarRating } from './StarRating';

/** Lo que pasa en el escenario: reacciones y estrellas para quien está cantando. */
export function LiveStage({
  view,
  act,
  quiet,
  meId,
}: {
  view: PartyView;
  act: (a: PartyAction) => Promise<boolean>;
  quiet: (a: PartyAction) => void;
  /** quién de este cel está reaccionando (para el top de porras) */
  meId?: string;
}) {
  const turn = view.turn;
  if (!turn || !['singing', 'celebrating'].includes(view.status)) return null;
  const itsMe = view.mine.includes(turn.participantId);
  const canRate = view.settings.ratingsEnabled && !itsMe;
  if (view.status === 'celebrating' && !canRate) return null;

  return (
    <section className="panel flex flex-col gap-3 bg-gradient-to-br from-pink/25 to-cyan/10 p-4">
      <div className="text-center">
        <p className="text-sm text-muted">{view.status === 'singing' ? '🎤 Está cantando' : '👏 Acaba de cantar'}</p>
        <p className="title-gold font-display text-3xl font-black leading-tight">{singers(turn)}</p>
      </div>
      {view.status === 'singing' && <ReactionBar onSend={(emojis) => quiet({ type: 'react', turnId: turn.id, emojis, ...(meId ? { participantId: meId } : {}) })} />}
      {canRate && (
        <div>
          <p className="mb-1 text-center font-display text-sm font-bold text-amber/90">Califícalo</p>
          <StarRating value={turn.myRating} onRate={(stars) => void act({ type: 'rate', turnId: turn.id, stars })} />
        </div>
      )}
    </section>
  );
}
