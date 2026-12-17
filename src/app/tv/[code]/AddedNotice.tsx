'use client';

import { thumb } from '@/lib/client/thumb';
import { useFreshAdds } from '@/lib/client/useFreshAdds';
import type { SongAdded } from '@/lib/party/types';

const SHOW_MS = 4500;

/** Aviso chiquito y discreto: "🎵 Claudia apartó «Hermoso Cariño»". */
export function AddedNotice({ adds }: { adds: SongAdded[] }) {
  const shown = useFreshAdds(adds, SHOW_MS);
  if (shown.length === 0) return null;
  return (
    <div className="pointer-events-none absolute right-4 top-20 z-30 flex w-[min(28vw,420px)] flex-col items-end gap-2" aria-live="polite">
      {shown.map((a) => (
        <div key={a.id} className="pop-in flex max-w-full items-center gap-3 rounded-2xl bg-black/60 p-2 pr-4 text-lg text-ink/90 backdrop-blur">
          {a.videoId && <img src={thumb(a.videoId)} alt="" className="h-12 w-[85px] shrink-0 rounded-lg object-cover" />}
          <p className="min-w-0">
            <span className="block truncate">
              🎵 <b className="text-cyan">{a.name}</b> apartó
            </span>
            <span className="block truncate text-base text-muted">{a.title}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
