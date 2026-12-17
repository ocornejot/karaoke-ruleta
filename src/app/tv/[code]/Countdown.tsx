'use client';

import { singers } from '@/lib/party/duet';
import type { PartyView } from '@/lib/party/view';

export function Countdown({ view, remainingMs }: { view: PartyView; remainingMs: number }) {
  const turn = view.turn!;
  const song = turn.song;
  const name = singers({ ...turn, singerName: turn.singerName || (view.participants.find((p) => p.id === turn.participantId)?.name ?? '') });
  const n = Math.max(0, Math.ceil(remainingMs / 1000));
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[2.2vh] px-10 py-[3vh] text-center">
      <p className="stamp text-[clamp(2.5rem,5vw,5rem)]">¡Sigue!</p>
      <p className="title-gold font-display text-[clamp(3rem,min(9vw,15vh),9rem)] font-black leading-[0.95]">{name}</p>
      {song?.partnerName && <p className="font-display text-4xl font-extrabold text-cyan">🤝 ¡A dueto!</p>}
      <p className="line-clamp-2 max-w-4xl text-balance text-[clamp(1.4rem,3.5vh,1.9rem)] italic text-ink/90">«{song?.title}»</p>
      {song?.dedication && (
        <p className="pop-in max-w-5xl panel px-10 py-4 font-display text-[clamp(2rem,4.5vw,4.5rem)] font-extrabold leading-tight text-amber">
          🎁 {song.dedication}
        </p>
      )}
      <p key={n} className="tick title-gold font-display text-[clamp(5rem,min(22vw,30vh),16rem)] font-black leading-none">
        {view.paused ? '⏸' : n}
      </p>
      {view.reminder.length > 0 && (
        <p className="text-2xl text-cyan">¡{view.reminder.join(', ')}, elijan canción! 🎵</p>
      )}
    </div>
  );
}
