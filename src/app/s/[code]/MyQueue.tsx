'use client';

import { moveId } from '@/lib/client/queue';
import { thumb } from '@/lib/client/thumb';
import type { PartyAction } from '@/lib/party/types';
import type { PublicParticipant } from '@/lib/party/view';

export function MyQueue({ participant, act, title = 'Mis canciones' }: { participant: PublicParticipant; act: (a: PartyAction) => Promise<boolean>; title?: string }) {
  const ids = participant.queue.map((s) => s.id);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-bold">
        {title} <span className="text-base font-normal text-muted">{participant.queue.length}/10</span>
      </h2>
      {participant.queue.length === 0 && <p className="text-sm text-muted">Todavía no hay canciones.</p>}
      <ol className="flex flex-col gap-2">
        {participant.queue.map((s, i) => (
          <li key={s.id} className={`flex items-center gap-2 rounded-2xl p-3 ${s.invalid ? 'bg-pink/15 ring-1 ring-pink/60' : 'bg-card'}`}>
            <span className="w-6 text-center font-display text-lg font-bold text-pink">{i + 1}</span>
            <img src={thumb(s.videoId)} alt="" className="h-10 w-[71px] shrink-0 rounded-md object-cover" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{s.title}</p>
              {s.invalid ? (
                <p className="text-xs font-semibold text-pink">No se pudo reproducir · quítala o busca otra versión</p>
              ) : (
                <p className="truncate text-xs text-muted">
                  {s.partnerName && <b className="text-cyan">🤝 con {s.partnerName} · </b>}
                  {s.dedication ? `🎁 ${s.dedication}` : s.channel}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <IconBtn label="Subir" disabled={i === 0} onClick={() => act({ type: 'reorderQueue', participantId: participant.id, songIds: moveId(ids, i, -1) })}>↑</IconBtn>
              <IconBtn label="Bajar" disabled={i === ids.length - 1} onClick={() => act({ type: 'reorderQueue', participantId: participant.id, songIds: moveId(ids, i, 1) })}>↓</IconBtn>
              <IconBtn label="Quitar" onClick={() => act({ type: 'removeSong', participantId: participant.id, songId: s.id })}>✕</IconBtn>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button aria-label={label} disabled={disabled} onClick={onClick} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-lg disabled:opacity-30">
      {children}
    </button>
  );
}
