'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { upNext } from '@/lib/party/upNext';
import type { PartyView } from '@/lib/party/view';
import { useJoinUrl } from './useOrigin';

export function StatusBar({ view, overlay }: { view: PartyView; overlay?: boolean }) {
  const url = useJoinUrl(view.code);
  const queued = view.participants.reduce((n, p) => n + p.queue.filter((q) => !q.invalid).length, 0);
  const lineup = upNext(view, `${view.round}|${view.sungThisRound.length}`, view.turn?.participantId);
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setK((x) => x + 1), 5000);
    return () => clearInterval(id);
  }, []);
  const shown = lineup.length > 0 ? lineup[k % lineup.length] : null;
  // Quién falta en esta ronda (incluye a quien acaba de llegar y a quien no tiene canción: la ronda los espera).
  const pending = view.participants.filter(
    (p) => !p.postponed && !view.sungThisRound.includes(p.id) && p.id !== view.turn?.participantId,
  );
  return (
    <footer
      className={`z-20 flex items-center gap-5 px-6 py-3 text-lg ${overlay ? 'pointer-events-none absolute bottom-4 right-4 rounded-2xl bg-black/55 backdrop-blur' : 'border-t border-white/10 bg-black/20'}`}
    >
      {url && (
        // Grande y sin transparencia para que se pueda escanear desde lejos.
        <div className="shrink-0 rounded-lg bg-white p-1.5">
          <QRCodeSVG value={url} size={160} style={{ width: QR_SMALL, height: QR_SMALL }} />
        </div>
      )}
      <div className={overlay ? 'opacity-75' : ''}>
        <p className="font-mono text-2xl font-bold tracking-[0.25em]">{view.code}</p>
        <p className="text-sm text-muted">Escanea para unirte</p>
      </div>
      {overlay && (
        <div className="min-w-0 max-w-[22vw] text-base opacity-75">
          <p className="text-muted">🎵 {queued} {queued === 1 ? 'canción apartada' : 'canciones apartadas'}</p>
          {shown && (
            <p key={shown.participantId + k} className="fade-in-slow truncate">
              <b className="text-cyan">{shown.name}</b> — {shown.title}
            </p>
          )}
        </div>
      )}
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

/** QR de la esquina: crece con la pantalla para escanearlo desde lejos. */
const QR_SMALL = 'clamp(88px, 14vh, 160px)';
