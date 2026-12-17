'use client';

import { useEffect, useState } from 'react';
import { ReportBug } from '@/components/ReportBug';
import type { PartyAction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';

const MUSIC_LEVEL_TEXT = ['🔊 Volumen normal', '🔉 Bajita', '🔈 Muy bajita'];

/** Controles del anfitrión: aparecen al mover el mouse. */
export function HostControls({ view, act }: { view: PartyView; act: (a: PartyAction) => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const show = () => {
      setVisible(true);
      clearTimeout(t);
      t = setTimeout(() => setVisible(false), 3000);
    };
    window.addEventListener('mousemove', show);
    return () => {
      window.removeEventListener('mousemove', show);
      clearTimeout(t);
    };
  }, []);

  const canSkip = !!view.turn && ['spinning', 'choosing', 'countdown', 'singing'].includes(view.status);
  const singing = !!view.turn && view.status === 'singing';

  return (
    <div className={`absolute right-4 top-4 z-30 flex gap-2 transition-opacity ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
      <button className="btn-ghost bg-black/60 backdrop-blur" onClick={() => act({ type: view.paused ? 'resume' : 'pause' })}>
        {view.paused ? '▶ Reanudar' : '⏸ Pausar'}
      </button>
      {singing && (
        <>
          <button className="btn-ghost bg-black/60 backdrop-blur" onClick={() => act({ type: 'restartSong', turnId: view.turn!.id })}>
            ↺ Desde el inicio
          </button>
          <button className="btn-ghost bg-black/60 backdrop-blur" onClick={() => act({ type: 'songEnded', turnId: view.turn!.id })}>
            🎉 Terminar y aplaudir
          </button>
        </>
      )}
      {view.turn && (view.status === 'countdown' || singing) && (
        <button
          className="btn-ghost bg-black/60 backdrop-blur"
          onClick={() => {
            if (confirm(`¿Cambiarle la canción a ${view.turn!.singerName}? Se quita esta y elige otra sin perder su turno.`)) act({ type: 'changeSong', turnId: view.turn!.id });
          }}
        >
          🔄 Cambiar canción
        </button>
      )}
      {view.status === 'waiting' && view.sungThisRound.length > 0 && (
        <button
          className="btn-ghost bg-black/60 backdrop-blur"
          onClick={() => {
            if (confirm('¿Seguir con la siguiente ronda sin esperar a quienes no han apartado canción?')) act({ type: 'nextRound' });
          }}
        >
          ⏭ Siguiente ronda
        </button>
      )}
      <button className="btn-ghost bg-black/60 backdrop-blur" disabled={!canSkip} onClick={() => view.turn && act({ type: 'skip', turnId: view.turn.id })}>
        ⏭ Saltar
      </button>
      <button
        className="btn-ghost bg-black/60 backdrop-blur"
        onClick={() => act({ type: 'setSetting', key: 'announcerVoice', value: !view.settings.announcerVoice })}
      >
        {view.settings.announcerVoice ? '🔊 Voz' : '🔇 Voz'}
      </button>
      <button className="btn-ghost bg-black/60 backdrop-blur" onClick={() => act({ type: 'setSetting', key: 'waitingMusic', value: !view.settings.waitingMusic })}>
        {view.settings.waitingMusic ? '🎶 Música' : '🔇 Música'}
      </button>
      {view.settings.waitingMusic && (
        <button
          className="btn-ghost bg-black/60 backdrop-blur"
          onClick={() => act({ type: 'setMusicLevel', level: ((view.settings.musicLevel ?? 0) + 1) % 3 })}
          title="Volumen de la música de fondo"
        >
          {MUSIC_LEVEL_TEXT[view.settings.musicLevel ?? 0]}
        </button>
      )}
      <button
        className="btn-ghost bg-black/60 text-pink backdrop-blur"
        onClick={() => {
          if (confirm('¿Terminar la fiesta para todos? Ya no se podrá seguir cantando en esta sesión.')) act({ type: 'endParty' });
        }}
      >
        🏁 Terminar fiesta
      </button>
      <ReportBug from="tv" code={view.code} big label="🐞 Reportar error" className="btn-ghost bg-black/60 backdrop-blur" context={() => tvContext(view)} />
      <button
        className="btn-ghost bg-black/60 backdrop-blur"
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      >
        ⛶ Pantalla completa
      </button>
    </div>
  );
}

/** Lo que se manda con un reporte desde la tele. */
export function tvContext(view: PartyView) {
  return {
    status: view.status,
    round: view.round,
    paused: view.paused,
    turn: view.turn?.singerName ?? null,
    song: view.turn?.song?.title ?? null,
    participants: view.participants.map((p) => `${p.name}${p.isAdmin ? ' (admin)' : ''}: ${p.queue.length} canciones`),
    sungThisRound: view.sungThisRound.length,
  };
}
