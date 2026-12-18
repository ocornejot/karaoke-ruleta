'use client';

import { useEffect, useState } from 'react';
import { awards } from '@/lib/party/awards';
import { renderSummary } from '@/lib/client/shareCard';
import type { PartyView } from '@/lib/party/view';

/** Los premios de la noche y una imagen lista para mandar al grupo. */
export function ShareSummary({ view }: { view: PartyView }) {
  const prizes = awards(view.history, view.settings.ratingsEnabled);
  const [image, setImage] = useState<{ url: string; file: File } | null>(null);
  const [state, setState] = useState<'idle' | 'making' | 'failed'>('idle');
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image]);
  if (prizes.length === 0) return null;

  const sung = view.history.filter((p) => !p.skipped);
  const singers = new Set(sung.flatMap((p) => [p.participantId, p.partnerId].filter(Boolean))).size;

  async function make() {
    setState('making');
    try {
      const blob = await renderSummary({ awards: prizes, code: view.code, date: new Date(view.createdAt), singers, songs: sung.length });
      const file = new File([blob], `karaoke-${view.code}.png`, { type: 'image/png' });
      setImage({ url: URL.createObjectURL(blob), file });
      setState('idle');
      return file;
    } catch {
      setState('failed');
      return null;
    }
  }

  async function share() {
    const file = image?.file ?? (await make());
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: '🎤 ¡Así quedó la noche de karaoke!' });
      } catch {
        /* lo cerró sin compartir */
      }
    } else {
      // Sin "compartir" (compu): se descarga.
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  }

  return (
    <section className="flex flex-col gap-3 panel p-4">
      <h2 className="font-display text-xl font-bold">🏆 Premios de la noche</h2>
      <ul className="flex flex-col gap-2">
        {prizes.map((a) => (
          <li key={a.key} className="flex items-start gap-3 rounded-2xl bg-white/5 px-3 py-2">
            <span className="text-3xl leading-none">{a.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-amber/90">{a.title}</span>
              <b className="title-gold block font-display text-xl leading-tight">{a.name}</b>
              <span className="block text-sm text-muted">{a.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      {image && <img src={image.url} alt="Imagen con los premios de la noche" className="rounded-2xl shadow-lg" />}
      <button className="btn-primary py-4 text-lg" disabled={state === 'making'} onClick={share}>
        {state === 'making' ? 'Armando la imagen…' : '📲 Compartir los premios'}
      </button>
      {!image && (
        <button className="btn-ghost text-sm" disabled={state === 'making'} onClick={make}>
          👀 Ver la imagen primero
        </button>
      )}
      {state === 'failed' && <p className="text-sm text-pink">No se pudo armar la imagen. Intenta otra vez.</p>}
    </section>
  );
}
