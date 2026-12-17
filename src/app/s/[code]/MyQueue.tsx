'use client';

import { moveId } from '@/lib/client/queue';
import { thumb } from '@/lib/client/thumb';
import type { PartyAction } from '@/lib/party/types';
import type { PublicParticipant } from '@/lib/party/view';

export function MyQueue({
  participant,
  act,
  title = 'Mis canciones',
  choosing,
}: {
  participant: PublicParticipant;
  act: (a: PartyAction) => Promise<boolean>;
  title?: string;
  /** le toca y está eligiendo: cada canción trae "Cantar esta" */
  choosing?: boolean;
}) {
  const ids = participant.queue.map((s) => s.id);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-bold">
        {title} <span className="text-base font-normal text-muted">{participant.queue.length}/10</span>
      </h2>
      {participant.queue.length === 0 && <p className="text-sm text-muted">Todavía no hay canciones.</p>}
      <ol className="flex flex-col gap-2">
        {participant.queue.map((s, i) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-2 rounded-2xl p-3 ${s.invalid ? 'bg-pink/15 ring-1 ring-pink/60' : choosing ? 'bg-card ring-1 ring-pink/50' : 'bg-card'}`}>
            <span className="w-4 shrink-0 text-center font-display text-base font-bold text-pink">{i + 1}</span>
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
            {ids.length > 1 && (
              <div className="flex shrink-0 flex-col gap-1">
                <IconBtn small label="Subir" disabled={i === 0} onClick={() => act({ type: 'reorderQueue', participantId: participant.id, songIds: moveId(ids, i, -1) })}>↑</IconBtn>
                <IconBtn small label="Bajar" disabled={i === ids.length - 1} onClick={() => act({ type: 'reorderQueue', participantId: participant.id, songIds: moveId(ids, i, 1) })}>↓</IconBtn>
              </div>
            )}
            <IconBtn label="Quitar" onClick={() => act({ type: 'removeSong', participantId: participant.id, songId: s.id })}>✕</IconBtn>
            {choosing && !s.invalid && (
              <button className="btn-primary w-full py-2.5" onClick={() => act({ type: 'chooseSong', participantId: participant.id, songId: s.id })}>
                🎤 Cantar esta
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function IconBtn({ label, onClick, disabled, small, children }: { label: string; onClick: () => void; disabled?: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <button
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid shrink-0 place-items-center rounded-xl bg-white/10 disabled:opacity-30 ${small ? 'h-7 w-9 text-sm' : 'h-10 w-10 text-lg'}`}
    >
      {children}
    </button>
  );
}
