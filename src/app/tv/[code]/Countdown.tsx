'use client';

import { singers } from '@/lib/party/duet';
import type { PartyView } from '@/lib/party/view';

export function Countdown({ view, remainingMs }: { view: PartyView; remainingMs: number }) {
  const turn = view.turn!;
  const song = turn.song;
  const name = singers({ ...turn, singerName: turn.singerName || (view.participants.find((p) => p.id === turn.participantId)?.name ?? '') });
  const n = Math.max(0, Math.ceil(remainingMs / 1000));
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-10 text-center">
      <p className="text-4xl uppercase tracking-widest text-muted">Sigue</p>
      <p className="font-display text-[clamp(3rem,9vw,9rem)] font-extrabold leading-none text-pink">{name}</p>
      {song?.partnerName && <p className="font-display text-4xl font-extrabold text-cyan">🤝 ¡A dueto!</p>}
      <p className="max-w-4xl text-3xl text-ink/90">{song?.title}</p>
      {song?.dedication && (
        <p className="pop-in max-w-5xl rounded-3xl border-2 border-amber/70 bg-amber/15 px-10 py-4 font-display text-[clamp(2rem,4.5vw,4.5rem)] font-extrabold leading-tight text-amber">
          🎁 {song.dedication}
        </p>
      )}
      <p key={n} className="tick mt-6 font-display text-[clamp(6rem,22vw,18rem)] font-black leading-none text-amber">
        {view.paused ? '⏸' : n}
      </p>
      {view.reminder.length > 0 && (
        <p className="text-2xl text-cyan">¡{view.reminder.join(', ')}, elijan canción! 🎵</p>
      )}
    </div>
  );
}
