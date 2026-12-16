'use client';

import { useEffect, useState } from 'react';
import type { PartyView } from '@/lib/party/view';

const SHOW_MS = 6000;

/** Aviso de unos segundos cuando un video no se pudo reproducir. */
export function FailureNotice({ view }: { view: PartyView }) {
  const f = view.lastFailure;
  const [hidden, setHidden] = useState<number | null>(null);

  useEffect(() => {
    if (!f) return;
    const t = setTimeout(() => setHidden(f.at), SHOW_MS);
    return () => clearTimeout(t);
  }, [f]);

  if (!f || hidden === f.at) return null;
  const name = view.participants.find((p) => p.id === f.participantId)?.name ?? '';
  return (
    <div className="pop-in absolute inset-x-0 top-6 z-40 mx-auto w-fit max-w-[80vw] rounded-3xl bg-pink px-8 py-5 text-center text-2xl font-semibold text-white shadow-2xl">
      😬 No se pudo reproducir «{f.title}»{name && ` de ${name}`}.
      <br />
      <span className="text-xl font-normal">YouTube no permite usar ese video fuera de su página. Elijan otra versión.</span>
    </div>
  );
}
