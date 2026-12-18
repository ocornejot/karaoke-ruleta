'use client';

import { QRCodeSVG } from 'qrcode.react';
import { Brand } from '@/components/stage/Brand';
import { ScaleToFit } from './ScaleToFit';
import type { PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';
import { danceStyle } from './danceStyle';
import { UpNext } from './UpNext';
import { useJoinUrl } from './useOrigin';

const COUNTDOWNS = [5, 10, 15, 20, 30, 45, 60];

const NO_ADMIN_CONFIRM =
  '¿Seguro que quieres empezar la fiesta SIN un admin?\n\n' +
  'El admin controla la fiesta desde su cel: pausar, saltar, cambiar canción, ayudar a elegir y terminar la fiesta.\n\n' +
  'Para hacer admin a alguien: toca su nombre en la lista de participantes de esta pantalla (se pone amarillo con ⭐).\n\n' +
  'Aceptar = empezar sin admin · Cancelar = elegir un admin primero';

export function Lobby({ view, act, onStart }: { view: PartyView; act: (a: PartyAction) => void; onStart: () => void }) {
  const url = useJoinUrl(view.code);
  const admins = view.participants.filter((p) => p.isAdmin);
  const start = () => {
    // Siempre preguntar si nadie es admin: es fácil olvidarlo.
    if (admins.length === 0 && !confirm(NO_ADMIN_CONFIRM)) return;
    onStart();
  };
  return (
    // Todo cabe en la pantalla: el QR toma el alto que haya (lo más grande posible para escanearlo de lejos)
    // y la columna de la derecha se encoge si hace falta.
    <div className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-center gap-[4vw] px-[4vw] py-[4vh]">
      <div className="pop-in beat-card flex flex-col items-center gap-[1.4vh] rounded-[2.5rem] bg-white p-[min(2rem,3.5vh)] text-stage ring-[10px] ring-amber/80">
        {url && <QRCodeSVG value={url} size={480} level="M" style={{ width: QR_SIZE, height: QR_SIZE }} />}
        <p className="text-[clamp(0.9rem,2.4vh,1.125rem)]">Escanea para unirte</p>
        <p className="font-mono text-[clamp(1.8rem,6vh,3rem)] font-black leading-none tracking-[0.3em]">{view.code}</p>
        {url && <p className="max-w-[min(480px,40vw)] break-all text-center text-[clamp(0.7rem,1.8vh,0.875rem)] text-stage/60">{url}</p>}
      </div>

      <ScaleToFit className="h-full">
      {/* margen para que el logo, que late con la música, no se salga de la orilla */}
      <div className="flex flex-col gap-8 px-6 py-4">
        <h1 className="beat text-7xl">
          <Brand />
        </h1>
        <p className="max-w-xl text-2xl text-muted">Escaneen el código, pongan su nombre y aparten sus canciones. La ruleta decide quién canta. 🎤</p>

        <div>
          <p className="mb-3 font-display text-lg font-bold text-amber/90">Participantes ({view.participants.length})</p>
          {admins.length === 0 ? (
            <p className="mb-4 max-w-2xl rounded-2xl bg-amber/15 px-5 py-3 text-lg text-amber">
              ⭐ <b>Nadie es admin todavía.</b> Toca el nombre de alguien aquí abajo para hacerlo admin: desde su cel podrá pausar, saltar,
              cambiar canciones y terminar la fiesta.
            </p>
          ) : (
            <p className="mb-4 text-lg text-muted">
              ⭐ Admin: <b className="text-amber">{admins.map((p) => p.name).join(', ')}</b> · toca un nombre para quitar o poner admin
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {view.participants.length === 0 && <p className="text-xl text-muted">Esperando a que alguien se una…</p>}
            {view.participants.map((p, i) => (
              <button
                key={p.id}
                onClick={() => act({ type: 'setAdmin', participantId: p.id, isAdmin: !p.isAdmin })}
                className={`pop-in rounded-full px-5 py-2 text-xl font-semibold ${p.isAdmin ? 'bg-amber text-stage' : 'bg-white/10'}`}
              >
                <span className="dance" style={danceStyle(i)}>
                  {p.isAdmin && '⭐ '}
                  {p.name}
                  <span className="ml-2 text-base opacity-60">{p.queue.length}🎵</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <UpNext view={view} />

        <div className="flex flex-wrap gap-3">
          <Toggle on={view.settings.ratingsEnabled} onClick={() => act({ type: 'setSetting', key: 'ratingsEnabled', value: !view.settings.ratingsEnabled })}>
            ⭐ Calificaciones con estrellas
          </Toggle>
          <Toggle on={view.settings.waitingMusic} onClick={() => act({ type: 'setSetting', key: 'waitingMusic', value: !view.settings.waitingMusic })}>
            🎶 Música de espera
          </Toggle>
          <Toggle
            on={view.settings.rouletteMode === 'everyone'}
            onClick={() => act({ type: 'setRouletteMode', mode: view.settings.rouletteMode === 'everyone' ? 'withSong' : 'everyone' })}
          >
            🎲 La ruleta escoge también a quien no tiene canción
          </Toggle>
          <Toggle on={view.settings.announcerVoice} onClick={() => act({ type: 'setSetting', key: 'announcerVoice', value: !view.settings.announcerVoice })}>
            🔊 Voz del anunciador
          </Toggle>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-lg text-muted">
            Cuenta regresiva
            <select
              className="field w-auto py-2"
              value={view.countdownSeconds}
              onChange={(e) => act({ type: 'setCountdown', seconds: Number(e.target.value) })}
            >
              {COUNTDOWNS.map((s) => (
                <option key={s} value={s} className="text-black">
                  {s} s
                </option>
              ))}
            </select>
          </label>
          <button className="btn-primary px-10 py-5 text-2xl" onClick={start}>
            ¡Empezar fiesta!
          </button>
        </div>
      </div>
      </ScaleToFit>
    </div>
  );
}

/** El QR crece con la pantalla (hasta 480 px, sin pasar del 40 % del ancho), dejando lugar para el código y los textos. */
const QR_SIZE = 'clamp(160px, min(calc(100dvh - 18rem), 40vw), 480px)';

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={`rounded-full px-5 py-2 text-lg font-semibold ${on ? 'bg-cyan text-stage' : 'bg-white/10 text-muted'}`}>
      {children} · {on ? 'Sí' : 'No'}
    </button>
  );
}
