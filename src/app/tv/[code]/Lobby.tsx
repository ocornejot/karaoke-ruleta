'use client';

import { QRCodeSVG } from 'qrcode.react';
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
    <div className="grid flex-1 grid-cols-1 items-center gap-12 p-12 lg:grid-cols-[auto_1fr]">
      <div className="pop-in beat-card flex flex-col items-center gap-5 rounded-[2.5rem] bg-white p-8 text-stage">
        {url && <QRCodeSVG value={url} size={320} level="M" />}
        <p className="text-lg">Escanea para unirte</p>
        <p className="font-mono text-5xl font-black tracking-[0.3em]">{view.code}</p>
        {url && <p className="max-w-[320px] break-all text-center text-sm text-stage/60">{url}</p>}
      </div>

      <div className="flex flex-col gap-8">
        <h1 className="font-display text-7xl font-extrabold leading-[0.95] tracking-tight">
          Karaoke <span className="beat beat-glow inline-block text-pink">Ruleta</span>
        </h1>
        <p className="max-w-xl text-2xl text-muted">Escaneen el código, pongan su nombre y aparten sus canciones. La ruleta decide quién canta. 🎤</p>

        <div>
          <p className="mb-3 text-sm uppercase tracking-wider text-muted">Participantes ({view.participants.length})</p>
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
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={`rounded-full px-5 py-2 text-lg font-semibold ${on ? 'bg-cyan text-stage' : 'bg-white/10 text-muted'}`}>
      {children} · {on ? 'Sí' : 'No'}
    </button>
  );
}
