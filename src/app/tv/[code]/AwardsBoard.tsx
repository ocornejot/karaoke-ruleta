'use client';

import { QRCodeSVG } from 'qrcode.react';
import type { Award } from '@/lib/party/awards';
import { useJoinUrl } from './useOrigin';

/** Los premios del final: una tarjeta por premio, como entrega de premios. */
export function AwardsBoard({ awards }: { awards: Award[] }) {
  // Renglones parejos y el último centrado: 4 → 2+2, 5 → 3+2, 7 → 4+3.
  const n = awards.length;
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4;
  return (
    <ul className="flex w-full flex-wrap justify-center gap-5">
      {awards.map((a, i) => (
        <li
          key={a.key}
          className="pop-in panel flex flex-col items-center gap-1 px-6 py-5 text-center"
          style={{ width: `calc((100% - ${cols - 1} * 1.25rem) / ${cols})`, animationDelay: `${0.25 + i * 0.18}s`, animationFillMode: 'both' }}
        >
          <span className="text-6xl leading-none" aria-hidden>
            {a.icon}
          </span>
          <p className="mt-2 font-display text-xl font-bold text-amber/90">{a.title}</p>
          <p className="title-gold font-display text-5xl font-black leading-tight [overflow-wrap:anywhere]">{a.name}</p>
          <p className="line-clamp-2 text-xl text-muted">{a.detail}</p>
        </li>
      ))}
    </ul>
  );
}

/** QR del final: abre la fiesta en el cel para llevarse el resumen y compartirlo. */
export function TakeHomeQR({ code }: { code: string }) {
  const url = useJoinUrl(code);
  if (!url) return null;
  return (
    <div className="flex items-center gap-4 panel px-5 py-3 text-left">
      <div className="shrink-0 rounded-lg bg-white p-1.5">
        <QRCodeSVG value={url} size={160} style={{ width: 120, height: 120 }} />
      </div>
      <p className="max-w-[16rem] text-xl">
        📲 Escanea para <b>llevarte el resumen</b> y mandarlo al grupo
      </p>
    </div>
  );
}
