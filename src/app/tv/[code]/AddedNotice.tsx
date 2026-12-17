'use client';

import { thumb } from '@/lib/client/thumb';
import { useFreshAdds } from '@/lib/client/useFreshAdds';
import type { SongAdded } from '@/lib/party/types';

const SHOW_MS = 4500;

/**
 * Aviso chiquito y discreto: "🎵 Claudia apartó «Hermoso Cariño»".
 * `low`: alguien está cantando → abajo a la izquierda, más chico, para no tapar la letra.
 */
export function AddedNotice({ adds, low }: { adds: SongAdded[]; low?: boolean }) {
  const shown = useFreshAdds(adds, SHOW_MS);
  if (shown.length === 0) return null;
  const visible = low ? shown.slice(-1) : shown;
  return (
    <div
      className={`pointer-events-none absolute z-30 flex flex-col gap-2 ${
        low ? 'bottom-6 left-4 w-[min(24vw,340px)] items-start opacity-80' : 'right-4 top-20 w-[min(28vw,420px)] items-end'
      }`}
      aria-live="polite"
    >
      {visible.map((a) => (
        <div key={a.id} className={`pop-in flex max-w-full items-center gap-3 rounded-2xl bg-black/60 p-2 pr-4 text-ink/90 backdrop-blur ${low ? 'text-base' : 'text-lg'}`}>
          {a.videoId && <img src={thumb(a.videoId)} alt="" className={`shrink-0 rounded-lg object-cover ${low ? 'h-9 w-16' : 'h-12 w-[85px]'}`} />}
          <p className="min-w-0">
            <span className="block truncate">
              🎵 <b className="text-cyan">{a.name}</b> apartó
            </span>
            <span className={`block truncate text-muted ${low ? 'text-sm' : 'text-base'}`}>{a.title}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
