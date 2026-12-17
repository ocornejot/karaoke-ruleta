import type { PartyState } from './types';

export type Taken = { participantId: string; name: string; when: 'now' | 'queued' | 'sung' };

type Source = {
  participants: Pick<PartyState['participants'][number], 'id' | 'name' | 'queue'>[];
  turn: { participantId: string; singerName: string; song: { videoId: string } | null } | null;
  history: PartyState['history'];
};

/** ¿Alguien ya tiene esta canción? Para avisar antes de apartar la misma. Ahorita > apartada > ya cantada. */
export function takenBy(s: Source, videoId: string): Taken | null {
  if (s.turn?.song?.videoId === videoId) {
    const p = s.participants.find((x) => x.id === s.turn!.participantId);
    return { participantId: s.turn.participantId, name: p?.name ?? s.turn.singerName, when: 'now' };
  }
  const q = s.participants.find((p) => p.queue.some((x) => !x.invalid && x.videoId === videoId));
  if (q) return { participantId: q.id, name: q.name, when: 'queued' };
  const h = s.history.find((x) => !x.skipped && x.videoId === videoId);
  if (h) return { participantId: h.participantId, name: h.name, when: 'sung' };
  return null;
}
