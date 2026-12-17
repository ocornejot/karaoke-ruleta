import type { PartyView } from '@/lib/party/view';

/** "Ana te invitó a un dueto": no hay que aceptar, es para que se pongan de acuerdo. */
export function DuetInvites({ view, participantId }: { view: PartyView; participantId: string }) {
  const invites = view.participants.flatMap((p) =>
    p.id === participantId ? [] : p.queue.filter((q) => q.partnerId === participantId && !q.invalid).map((q) => ({ from: p.name, song: q })),
  );
  if (invites.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 rounded-3xl bg-cyan/10 p-4 ring-1 ring-cyan/40">
      <h2 className="font-display text-lg font-bold text-cyan">🤝 Te invitaron a cantar</h2>
      <ul className="flex flex-col gap-1">
        {invites.map(({ from, song }) => (
          <li key={song.id} className="text-sm">
            <b>{from}</b> quiere cantar contigo <span className="text-muted">«{song.title}»</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Cuando salga, cantan juntos y en esa ronda ya no te toca a ti solo.</p>
    </section>
  );
}
