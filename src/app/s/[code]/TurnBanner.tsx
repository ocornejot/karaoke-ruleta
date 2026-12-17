import { turnStatus } from '@/lib/client/turnStatus';
import type { PartyView } from '@/lib/party/view';

export function TurnBanner({ view, participantId }: { view: PartyView; participantId: string }) {
  if (view.status === 'lobby') {
    return <Banner tone="muted">La fiesta aún no empieza. Ve apartando tus canciones 🎶</Banner>;
  }
  if (view.status === 'choosing' && view.turn?.participantId === participantId && view.turn.changing) {
    return <Banner tone="pink">🔄 ¡Cambio de canción! Elige otra (de tu lista o apártala nueva) y entras de una vez</Banner>;
  }
  if (view.status === 'choosing' && view.turn?.participantId === participantId) {
    return <Banner tone="pink">🎤 ¡Te toca! Elige tu canción, todos te esperan</Banner>;
  }
  // Dueto: al invitado también le toca, aunque la canción sea de quien lo invitó.
  if (view.turn?.song?.partnerId === participantId && ['countdown', 'singing'].includes(view.status)) {
    return <Banner tone="pink">🤝 ¡Te toca! Dueto con {view.turn.singerName}</Banner>;
  }
  const s = turnStatus(view, participantId);
  switch (s.kind) {
    case 'singing':
      return <Banner tone="pink">🎤 ¡Te toca!</Banner>;
    case 'up_next':
      return <Banner tone="amber">¡Prepárate, sigues!</Banner>;
    case 'spinning':
      return <Banner tone="amber">🎲 ¡Está girando la ruleta! Mira la tele</Banner>;
    case 'sung_this_round':
      return <Banner tone="muted">Ya cantaste esta ronda 👏</Banner>;
    case 'no_songs':
      // La ronda lo está esperando: que se note.
      if (view.status === 'waiting' && view.sungThisRound.length > 0 && !view.sungThisRound.includes(participantId)) {
        return <Banner tone="pink">🎤 ¡Todos te esperan! Aparta una canción y te toca en esta ronda</Banner>;
      }
      return <Banner tone="amber">Aparta una canción para entrar a la ruleta</Banner>;
    case 'waiting':
      return <Banner tone="muted">{s.eligibleCount === 0 ? 'Puedes salir en el siguiente giro' : `Faltan unos ${s.eligibleCount} turnos`}</Banner>;
  }
}

function Banner({ tone, children }: { tone: 'pink' | 'amber' | 'muted'; children: React.ReactNode }) {
  const cls = { pink: 'bg-pink text-white animate-pulse', amber: 'bg-amber text-stage', muted: 'bg-white/10 text-ink' }[tone];
  return <div className={`rounded-2xl px-4 py-2.5 text-center text-[0.95rem] font-semibold leading-snug ${cls}`}>{children}</div>;
}
