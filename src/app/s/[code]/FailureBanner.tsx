'use client';

import type { PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';

export function FailureBanner({ view, participantId, act }: { view: PartyView; participantId: string; act: (a: PartyAction) => Promise<boolean> }) {
  const f = view.lastFailure;
  if (!f || f.participantId !== participantId) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-pink/20 p-3 text-sm ring-1 ring-pink">
      <p className="flex-1">
        😬 No se pudo reproducir <b>«{f.title}»</b>. YouTube no permite usar ese video fuera de su página. Busca otra versión y agrégala.
      </p>
      <button aria-label="Cerrar aviso" className="text-lg" onClick={() => act({ type: 'dismissFailure' })}>
        ✕
      </button>
    </div>
  );
}
