'use client';

import { useState } from 'react';
import { MAX_QUEUE, type PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';
import { takenBy } from '@/lib/party/taken';
import { MyQueue } from './MyQueue';
import { SongPicker } from './SongPicker';

type AddInput = { link?: string; videoId?: string; dedication?: string; partnerId?: string };

/** las mismas opciones que en la tele */
const COUNTDOWNS = [5, 10, 15, 20, 30, 45, 60];

const STATUS_TEXT: Record<PartyView['status'], string> = {
  lobby: 'La fiesta no ha empezado',
  spinning: 'Girando la ruleta',
  choosing: 'Eligiendo canción',
  countdown: 'Cuenta regresiva',
  singing: 'Cantando',
  celebrating: 'Aplausos',
  waiting: 'Esperando canciones',
  ended: 'La fiesta terminó',
};

export function AdminPanel({
  view,
  act,
  addFor,
}: {
  view: PartyView;
  act: (a: PartyAction) => Promise<boolean>;
  /** el admin aparta una canción por alguien (p. ej. a quien le tocó y no tiene) */
  addFor?: (participantId: string, input: AddInput) => Promise<boolean>;
}) {
  const singer = view.participants.find((p) => p.id === view.turn?.participantId);
  // a quién le está apartando canción el admin (por si alguien necesita ayuda)
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const canSkip = !!view.turn && ['spinning', 'choosing', 'countdown', 'singing'].includes(view.status);
  const singing = !!view.turn && view.status === 'singing';
  // La ronda espera a quienes no han cantado y no tienen canción.
  const waitingFor =
    view.status === 'waiting' && view.sungThisRound.length > 0
      ? view.participants.filter((p) => !p.postponed && !view.sungThisRound.includes(p.id)).map((p) => p.name)
      : [];

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 panel p-4">
        <p className="font-display text-base font-bold text-amber/90">
          {STATUS_TEXT[view.status]}
          {view.paused && ' · en pausa'} · Ronda {view.round}
        </p>
        {singer && view.turn ? (
          <div>
            <p className="font-display text-2xl font-bold">{singer.name}</p>
            <p className="text-sm text-muted">{view.turn.song?.title ?? (view.turn.changing ? '🔄 Cambiando de canción…' : 'Está eligiendo canción…')}</p>
          </div>
        ) : (
          <p className="text-muted">Nadie en turno.</p>
        )}
        {waitingFor.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl bg-amber/10 p-3">
            <p className="text-sm">
              La ronda está esperando a <b className="text-amber">{waitingFor.join(', ')}</b>: les falta apartar canción.
            </p>
            <button
              className="btn-ghost text-sm"
              onClick={() => {
                if (confirm(`¿Seguir con la siguiente ronda sin ${waitingFor.join(', ')}?`)) act({ type: 'nextRound' });
              }}
            >
              ⏭ Seguir con la siguiente ronda
            </button>
          </div>
        )}
        {view.status === 'choosing' && singer && addFor && (
          <div className="flex flex-col gap-3 rounded-2xl bg-pink/10 p-3">
            <p className="text-sm">
              🎤 Le tocó a <b>{singer.name}</b> y necesita canción. Ayúdale a elegirla aquí (o que la aparte desde su cel):
            </p>
            <SongPicker
              full={singer.queue.length >= 10}
              meId={singer.id}
              taken={(videoId) => takenBy(view, videoId)}
              partners={view.participants.filter((p) => p.id !== singer.id).map((p) => ({ id: p.id, name: p.name }))}
              onAdd={(input) => addFor(singer.id, input)}
            />
          </div>
        )}
        {view.status === 'choosing' && singer && singer.queue.some((q) => !q.invalid) && (
          <div className="flex flex-col gap-2 rounded-2xl bg-pink/10 p-3">
            <p className="text-sm">Elige por {singer.name} una de sus canciones (o que aparte otra desde su cel):</p>
            {singer.queue
              .filter((q) => !q.invalid)
              .map((q) => (
                <button
                  key={q.id}
                  className="btn-ghost justify-start overflow-hidden text-left text-sm"
                  onClick={() => act({ type: 'chooseSong', participantId: singer.id, songId: q.id })}
                >
                  🎤 <span className="min-w-0 truncate">{q.title}</span>
                </button>
              ))}
          </div>
        )}
        {(view.status === 'countdown' || singing) && view.turn && (
          <button
            className="btn-ghost text-sm"
            onClick={() => {
              if (confirm(`¿Cambiarle la canción a ${singer?.name ?? 'quien canta'}? Se quita esta y elige otra sin perder su turno.`))
                act({ type: 'changeSong', turnId: view.turn!.id });
            }}
          >
            🔄 Cambiar canción (se equivocó)
          </button>
        )}
        {singing && (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary bg-cyan text-stage" onClick={() => act({ type: 'songEnded', turnId: view.turn!.id })}>
              🎉 Terminar y aplaudir
            </button>
            <button className="btn-ghost" onClick={() => act({ type: 'restartSong', turnId: view.turn!.id })}>
              ↺ Desde el inicio
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" disabled={!canSkip} onClick={() => view.turn && act({ type: 'skip', turnId: view.turn.id })}>
            ⏭ Saltar canción
          </button>
          {view.paused ? (
            <button className="btn-ghost" onClick={() => act({ type: 'resume' })}>
              ▶ Reanudar
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => act({ type: 'pause' })}>
              ⏸ Pausar
            </button>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2 panel p-4">
        <Setting on={view.settings.ratingsEnabled} onClick={() => act({ type: 'setSetting', key: 'ratingsEnabled', value: !view.settings.ratingsEnabled })}>
          ⭐ Calificaciones con estrellas
        </Setting>
        <Setting on={view.settings.waitingMusic} onClick={() => act({ type: 'setSetting', key: 'waitingMusic', value: !view.settings.waitingMusic })}>
          🎶 Música de espera
        </Setting>
        {view.settings.waitingMusic && (
          <div className="flex flex-col gap-2 rounded-2xl bg-white/5 px-4 py-3">
            <p className="text-sm">Volumen de la música</p>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Volumen de la música">
              {(['Normal', 'Bajita', 'Muy bajita'] as const).map((label, level) => {
                const on = (view.settings.musicLevel ?? 0) === level;
                return (
                  <button
                    key={label}
                    role="radio"
                    aria-checked={on}
                    onClick={() => act({ type: 'setMusicLevel', level })}
                    className={`rounded-xl px-2 py-2 text-sm font-bold ${on ? 'bg-cyan text-stage' : 'bg-white/10 text-muted'}`}
                  >
                    {['🔊', '🔉', '🔈'][level]} {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <Setting
          on={view.settings.rouletteMode === 'everyone'}
          onClick={() => act({ type: 'setRouletteMode', mode: view.settings.rouletteMode === 'everyone' ? 'withSong' : 'everyone' })}
        >
          <span className="flex flex-col">
            <span>🎲 La ruleta escoge también a quien no tiene canción</span>
            <span className="text-xs text-muted">
              {view.settings.rouletteMode === 'everyone'
                ? 'Si le toca a alguien sin canción, la elige en ese momento (el admin le puede ayudar).'
                : 'Ahorita: tienen prioridad quienes ya apartaron canción.'}
            </span>
          </span>
        </Setting>
        <div className="flex flex-col gap-2 rounded-2xl bg-white/5 px-4 py-3">
          <p className="text-sm">⏱ Segundos antes de que pase a cantar</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Segundos de cuenta regresiva">
            {COUNTDOWNS.map((n) => {
              const on = view.countdownSeconds === n;
              return (
                <button
                  key={n}
                  role="radio"
                  aria-checked={on}
                  onClick={() => act({ type: 'setCountdown', seconds: n })}
                  className={`min-w-12 rounded-xl px-3 py-2 text-sm font-bold ${on ? 'bg-cyan text-stage' : 'bg-white/10 text-muted'}`}
                >
                  {n}s
                </button>
              );
            })}
          </div>
        </div>
        <Setting on={view.settings.announcerVoice} onClick={() => act({ type: 'setSetting', key: 'announcerVoice', value: !view.settings.announcerVoice })}>
          🔊 Voz del anunciador
        </Setting>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Participantes ({view.participants.length})</h2>
        {view.participants.map((p) => (
          <div key={p.id} className="flex flex-col gap-2 rounded-3xl border border-white/10 p-3">
            <div className="flex items-center gap-2">
              <p className="flex-1 font-semibold">
                {p.name}
                {p.isAdmin && <span className="ml-2 text-xs text-amber">admin</span>}
                {view.sungThisRound.includes(p.id) && <span className="ml-2 text-xs text-muted">ya cantó</span>}
                {p.postponed && <span className="ml-2 text-xs text-cyan">pospuesto (fuera de la ruleta)</span>}
              </p>
              {p.postponed ? (
                <button className="btn-ghost px-3 py-1.5 text-sm text-cyan" onClick={() => act({ type: 'unpostpone', participantId: p.id })}>
                  ↩ Regresar a la ruleta
                </button>
              ) : (
                <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => act({ type: 'postpone', participantId: p.id })}>
                  Posponer
                </button>
              )}
              <button
                className="btn-ghost px-3 py-1.5 text-sm text-pink"
                onClick={() => {
                  if (confirm(`¿Quitar a ${p.name} de la fiesta?`)) act({ type: 'removeParticipant', participantId: p.id });
                }}
              >
                Quitar
              </button>
            </div>
            {p.queue.length > 0 && <MyQueue participant={p} act={act} title="Canciones" />}
            {addFor &&
              (addingFor === p.id ? (
                <div className="flex flex-col gap-3 rounded-2xl bg-cyan/10 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm">
                      🎵 Apartando canción para <b>{p.name}</b>
                    </p>
                    <button className="btn-ghost shrink-0 px-3 py-1 text-sm" onClick={() => setAddingFor(null)}>
                      Listo
                    </button>
                  </div>
                  <SongPicker
                    key={p.id}
                    full={p.queue.length >= MAX_QUEUE}
                    meId={`admin:${p.id}`}
                    forName={p.name}
                    taken={(videoId) => takenBy(view, videoId)}
                    partners={view.participants.filter((x) => x.id !== p.id).map((x) => ({ id: x.id, name: x.name }))}
                    onAdd={(input) => addFor(p.id, input)}
                  />
                </div>
              ) : (
                <button className="btn-ghost self-start px-3 py-1.5 text-sm text-cyan" disabled={p.queue.length >= MAX_QUEUE} onClick={() => setAddingFor(p.id)}>
                  {p.queue.length >= MAX_QUEUE ? `Ya tiene ${MAX_QUEUE} canciones` : '🎵 Apartarle una canción'}
                </button>
              ))}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2 rounded-3xl border border-pink/40 p-4">
        <h2 className="font-display text-xl font-bold">🏁 Terminar fiesta</h2>
        <p className="text-sm text-muted">Cierra la sesión para todos: se apaga la música, ya no se aceptan canciones y la tele muestra el resumen de la noche.</p>
        <button
          className="btn bg-pink/20 text-pink"
          onClick={() => {
            if (confirm('¿Terminar la fiesta para todos? Ya no se podrá seguir cantando en esta sesión.')) act({ type: 'endParty' });
          }}
        >
          🏁 Terminar fiesta
        </button>
      </section>
    </div>
  );
}

function Setting({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button role="switch" aria-checked={on} onClick={onClick} className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3 text-left">
      <span>{children}</span>
      <span className={`rounded-full px-3 py-1 text-sm font-bold ${on ? 'bg-cyan text-stage' : 'bg-white/10 text-muted'}`}>{on ? 'Sí' : 'No'}</span>
    </button>
  );
}
