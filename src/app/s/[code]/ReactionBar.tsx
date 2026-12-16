'use client';

import { useEffect, useRef, useState } from 'react';
import { createBatcher } from '@/lib/client/batcher';
import { REACTION_EMOJIS } from '@/lib/party/types';

/** Botones de reacciones mientras alguien canta. Junta los toques para no saturar. */
export function ReactionBar({ onSend }: { onSend: (emojis: string[]) => void }) {
  const send = useRef(onSend);
  useEffect(() => {
    send.current = onSend;
  }, [onSend]);
  const batcher = useRef<ReturnType<typeof createBatcher> | null>(null);
  useEffect(() => () => batcher.current?.flush(), []);
  const [pops, setPops] = useState<{ id: number; emoji: string }[]>([]);
  const n = useRef(0);

  function tap(emoji: string) {
    batcher.current ??= createBatcher((e) => send.current(e), 1000);
    batcher.current.push(emoji);
    const id = ++n.current;
    setPops((p) => [...p.slice(-8), { id, emoji }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 900);
  }

  return (
    <div className="relative">
      <div className="grid grid-cols-6 gap-2">
        {REACTION_EMOJIS.map((e) => (
          <button key={e} onClick={() => tap(e)} aria-label={`Reaccionar ${e}`} className="grid h-14 place-items-center rounded-2xl bg-white/10 text-3xl active:scale-90">
            {e}
          </button>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 -top-2 h-0" aria-hidden>
        {pops.map((p) => (
          <span key={p.id} className="float-up absolute text-3xl" style={{ left: `${(p.id * 37) % 90}%`, animationDuration: '0.9s' }}>
            {p.emoji}
          </span>
        ))}
      </div>
    </div>
  );
}
