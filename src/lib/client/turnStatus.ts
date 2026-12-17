import type { PartyView } from '../party/view';

export type TurnStatus =
  | { kind: 'singing' }
  | { kind: 'up_next' }
  /** la ruleta está girando: nadie sabe todavía a quién le toca (ni su cel) */
  | { kind: 'spinning' }
  | { kind: 'sung_this_round' }
  | { kind: 'no_songs' }
  | { kind: 'waiting'; eligibleCount: number };

const hasValidSong = (p: PartyView['participants'][number]) => p.queue.some((q) => !q.invalid);

export function turnStatus(view: PartyView, participantId: string): TurnStatus {
  const turn = view.turn;
  if (turn?.participantId === participantId) {
    if (view.status === 'countdown' || view.status === 'singing') return { kind: 'singing' };
    // Solo cuando no se gira (último de la ronda) se puede avisar antes; si no, se arruina la sorpresa.
    if (view.status === 'spinning' && turn.lastOfRound) return { kind: 'up_next' };
  }
  if (view.sungThisRound.includes(participantId)) return { kind: 'sung_this_round' };
  if (view.status === 'spinning' && !turn?.lastOfRound) return { kind: 'spinning' };

  const me = view.participants.find((p) => p.id === participantId);
  if (!me || !hasValidSong(me)) return { kind: 'no_songs' };

  const eligibleCount = view.participants.filter(
    (p) => p.id !== participantId && p.id !== turn?.participantId && !view.sungThisRound.includes(p.id) && hasValidSong(p),
  ).length;
  return { kind: 'waiting', eligibleCount };
}
