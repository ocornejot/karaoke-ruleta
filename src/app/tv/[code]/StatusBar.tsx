'use client';

import { QRCodeSVG } from 'qrcode.react';
import type { PartyView } from '@/lib/party/view';
import { useJoinUrl } from './useOrigin';

export function StatusBar({ view, overlay }: { view: PartyView; overlay?: boolean }) {
  const url = useJoinUrl(view.code);
  const pending = view.participants.filter(
    (p) => !view.sungThisRound.includes(p.id) && p.id !== view.turn?.participantId && p.queue.some((q) => !q.invalid),
  );
  return (
    <footer
      className={`z-20 flex items-center gap-5 px-6 py-3 text-lg ${overlay ? 'pointer-events-none absolute right-4 top-16 rounded-2xl bg-black/55 opacity-70 backdrop-blur' : 'border-t border-white/10 bg-black/20'}`}
    >
      {url && (
        <div className="rounded-lg bg-white p-1">
          <QRCodeSVG value={url} size={overlay ? 56 : 72} />
        </div>
      )}
      <div>
        <p className="font-mono text-2xl font-bold tracking-[0.25em]">{view.code}</p>
        <p className="text-sm text-muted">Escanea para unirte</p>
      </div>
      {overlay && view.turn?.song.dedication && <p className="max-w-[24vw] truncate text-amber">🎁 {view.turn.song.dedication}</p>}
      {!overlay && (
        <>
          <div className="h-10 w-px bg-white/15" />
          <p>
            Ronda <b>{view.round}</b>
          </p>
          <p className="truncate text-muted">{pending.length > 0 ? `Faltan: ${pending.map((p) => p.name).join(', ')}` : 'Todos cantaron esta ronda'}</p>
        </>
      )}
    </footer>
  );
}
