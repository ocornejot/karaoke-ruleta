'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { recentErrors } from '@/lib/client/errorLog';

type Ctx = Record<string, string | number | boolean | null | string[]>;

/**
 * "🐞 Reportar un error": un cuadrito para contar qué pasó. Se manda junto con lo que se sabe
 * de la pantalla (fiesta, fase, navegador, últimos errores) para poder arreglarlo.
 */
export function ReportBug({
  from,
  code,
  name,
  context,
  className = '',
  label = '🐞 Reportar un error',
  big,
}: {
  from: 'tv' | 'cel';
  code?: string;
  name?: string;
  context?: () => Ctx;
  className?: string;
  label?: string;
  /** tele: letras más grandes */
  big?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  async function send() {
    if (!text.trim()) return;
    setState('sending');
    const ctx: Ctx = {
      page: location.pathname,
      browser: navigator.userAgent,
      screen: `${window.innerWidth}×${window.innerHeight}`,
      errors: recentErrors(),
      ...(context?.() ?? {}),
    };
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from, code, name, text, context: ctx }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState('sent');
      setText('');
      setTimeout(() => {
        setOpen(false);
        setState('idle');
      }, 2200);
    } catch {
      setState('failed');
    }
  }

  const sheet = open && (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center" onClick={() => state !== 'sending' && setOpen(false)}>
      <div
        role="dialog"
        aria-label="Reportar un error"
        className={`pop-in flex w-full flex-col gap-4 rounded-3xl bg-card p-5 ring-1 ring-white/10 ${big ? 'max-w-2xl text-xl' : 'max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {state === 'sent' ? (
          <p className="py-6 text-center font-display text-2xl font-bold text-cyan">✅ ¡Gracias! Ya nos llegó tu reporte</p>
        ) : (
          <>
            <h2 className={`font-display font-bold ${big ? 'text-3xl' : 'text-2xl'}`}>🐞 ¿Qué pasó?</h2>
            <p className="text-sm text-muted">Cuéntanos qué hiciste y qué salió mal. Mandamos también lo que se ve en pantalla para poder arreglarlo.</p>
            <textarea
              autoFocus
              className={`field min-h-32 resize-y ${big ? 'text-xl' : ''}`}
              placeholder="Ej.: Agregué a alguien y no se escuchó el vitoreo"
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {state === 'failed' && <p className="text-sm font-semibold text-pink">No se pudo mandar. Revisa la conexión e intenta otra vez.</p>}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setOpen(false)} disabled={state === 'sending'}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={send} disabled={!text.trim() || state === 'sending'}>
                {state === 'sending' ? 'Enviando…' : 'Enviar reporte'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {sheet && createPortal(sheet, document.body)}
    </>
  );
}
