'use client';

import { thumb } from '@/lib/client/thumb';
import { useFreshAdds } from '@/lib/client/useFreshAdds';
import type { PartyView } from '@/lib/party/view';

const SHOW_MS = 5000;

/** En el cel: "🎵 Nena apartó «…»", para no pedir la misma. No avisa de lo que apartó este mismo cel. */
export function AddedToast({ view }: { view: PartyView }) {
  const shown = useFreshAdds(view.recentAdds, SHOW_MS, (a) => !!a.participantId && view.mine.includes(a.participantId), 2);
  if (shown.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.25rem)] z-50 mx-auto flex max-w-md flex-col gap-2"
      aria-live="polite"
    >
      {shown.map((a) => (
        <div key={a.id} className="pop-in flex items-center gap-3 rounded-2xl border border-white/10 bg-stage/90 p-2 pr-3 shadow-2xl backdrop-blur-lg">
          {a.videoId && <img src={thumb(a.videoId)} alt="" className="h-10 w-[71px] shrink-0 rounded-lg object-cover" />}
          <p className="min-w-0 text-sm leading-tight">
            <span className="block truncate">
              🎵 <b className="text-cyan">{a.name}</b> apartó
            </span>
            <span className="block truncate text-muted">{a.title}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
