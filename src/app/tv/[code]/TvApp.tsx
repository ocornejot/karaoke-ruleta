'use client';

import { singers } from '@/lib/party/duet';
import { waitingMusicOn, musicGain } from '@/lib/party/music';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/client/api';
import { getHostKey } from '@/lib/client/identity';
import { useParty } from '@/lib/client/useParty';
import { directorAction } from '@/lib/party/director';
import type { PartyAction, Reaction } from '@/lib/party/types';
import type { PartyView } from '@/lib/party/view';
import { announce } from '@/lib/sound/announcer';
import { playSfx, preloadSfx } from '@/lib/sound/sfx';
import { useWaitingMusic } from '@/lib/sound/useWaitingMusic';
import { AddedNotice } from './AddedNotice';
import { Dance } from './Dance';
import { StageBackdrop } from '@/components/stage/StageBackdrop';
import { DancingNames } from './DancingNames';
import { FitBox } from './FitBox';
import { Celebration } from './Celebration';
import { Countdown } from './Countdown';
import { FailureNotice } from './FailureNotice';
import { FloatingReactions } from './FloatingReactions';
import { HostControls, tvContext } from './HostControls';
import { JoinCheer } from './JoinCheer';
import { ReportBug } from '@/components/ReportBug';
import { installErrorLog } from '@/lib/client/errorLog';
import { LanWarning } from './LanWarning';
import { Lobby } from './Lobby';
import { ScaleToFit } from './ScaleToFit';
import { Player } from './Player';
import { LastOfRound, Roulette } from './Roulette';
import { StatusBar } from './StatusBar';
import { TopBoard } from './TopBoard';
import { AwardsBoard, TakeHomeQR } from './AwardsBoard';
import { awards } from '@/lib/party/awards';
import { historyWithCurrent, tops } from '@/lib/party/tops';
import { startAt } from '@/lib/party/trim';

const noop = () => () => {};
const phaseKey = (v: PartyView) => `${v.status}|${v.turn?.id ?? ''}|${v.paused}`;

export function TvApp({ code }: { code: string }) {
  const hostKey = useSyncExternalStore(noop, () => getHostKey(code), () => undefined);
  const listeners = useRef(new Set<(r: Reaction[]) => void>());
  const onReaction = useCallback((r: Reaction[]) => listeners.current.forEach((fn) => fn(r)), []);
  const subscribeReactions = useCallback((fn: (r: Reaction[]) => void) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);
  const { view, error, setView } = useParty(code, null, onReaction);
  const [unlocked, setUnlocked] = useState(false);
  const [clock, setClock] = useState({ key: '', now: 0, seenAt: 0 });
  // El reloj puede traer por un instante la fase anterior: solo cuenta si es la fase actual.
  const phaseElapsed = view && clock.key === phaseKey(view) ? clock.now - clock.seenAt : 0;
  const musicOn = !!view && !!hostKey && waitingMusicOn(view, phaseElapsed);
  useWaitingMusic(musicOn, musicGain(view?.settings.musicLevel));
  const audio = useRef<AudioContext | null>(null);
  const getAudio = useCallback(() => audio.current, []);
  const phase = useRef<{ key: string; seenAt: number; sent: boolean }>({ key: '', seenAt: 0, sent: false });
  const revalidated = useRef<string | null>(null);
  const played = useRef<string | null>(null);

  const act = useCallback(
    async (action: PartyAction) => {
      if (!hostKey) return null;
      const r = await api.action(code, action, { hostKey });
      if (r.ok) setView(r.view);
      return r;
    },
    [code, hostKey, setView],
  );

  // El sonido de la tele se prende lo antes posible (el clic en "Crear fiesta" ya lo permite;
  // si no, con el primer clic o tecla): así los vítores del lobby sí se oyen.
  const ensureAudio = useCallback(() => {
    if (!audio.current) audio.current = new AudioContext();
    void audio.current.resume().catch(() => {});
    preloadSfx(audio.current);
  }, []);
  useEffect(() => {
    if (!hostKey) return;
    ensureAudio();
    window.addEventListener('pointerdown', ensureAudio);
    window.addEventListener('keydown', ensureAudio);
    return () => {
      window.removeEventListener('pointerdown', ensureAudio);
      window.removeEventListener('keydown', ensureAudio);
    };
  }, [hostKey, ensureAudio]);

  useEffect(installErrorLog, []);

  const unlockAudio = useCallback(() => {
    ensureAudio();
    setUnlocked(true);
  }, [ensureAudio]);

  // Reloj del director: decide cuándo pasar de ruleta → cuenta → canción → aplausos → ruleta.
  useEffect(() => {
    if (!view || !unlocked) return;
    const tick = () => {
      const t = Date.now();
      const key = phaseKey(view);
      if (phase.current.key !== key) phase.current = { key, seenAt: t, sent: false };
      setClock({ key, now: t, seenAt: phase.current.seenAt });
      const action = directorAction(view, phase.current.seenAt, t);
      if (action && !phase.current.sent) {
        phase.current.sent = true;
        void act(action).then((r) => {
          // Si falló la red (no un "stale"), reintenta en el siguiente tick.
          if (r && !r.ok && r.error !== 'stale' && phase.current.key === key) phase.current.sent = false;
        });
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [view, unlocked, act]);

  // Mientras alguien canta, revisa que las próximas canciones sigan funcionando.
  useEffect(() => {
    if (!view || !hostKey || view.status !== 'singing' || !view.turn) return;
    if (revalidated.current === view.turn.id) return;
    revalidated.current = view.turn.id;
    void api.revalidate(code, hostKey);
  }, [view, hostKey, code]);

  // Sonidos de cada fase: redoble en la ruleta, nombre + vítores al anunciar, aplausos al final.
  useEffect(() => {
    const ctx = audio.current;
    if (!view || !view.turn || !ctx || !unlocked) return;
    const key = `${view.status}|${view.turn.id}`;
    if (played.current === key) return;
    played.current = key;
    if (view.status === 'spinning' && !view.turn.lastOfRound) void playSfx(ctx, 'redoble');
    if (view.status === 'countdown') {
      if (view.settings.announcerVoice) void announce(singers(view.turn));
      setTimeout(() => void playSfx(ctx, 'anuncio'), 700);
    }
    if (view.status === 'celebrating') void playSfx(ctx, 'final');
  }, [view, unlocked]);

  if (hostKey === undefined) return null;
  if (!hostKey) {
    return (
      <Message>
        Esta pantalla no es la anfitriona de la fiesta <b>{code}</b>.{' '}
        <Link className="text-pink underline" href={`/s/${code}`}>
          Entrar como participante
        </Link>
      </Message>
    );
  }
  if (error === 'not_found') return <Message>No encontramos la fiesta {code}.</Message>;
  if (!view) return <Message>Cargando…</Message>;

  if (view.status === 'lobby') {
    return (
      <Screen view={view} dance={musicOn}>
        <JoinCheer view={view} getAudio={getAudio} unlocked={unlocked} />
        <Lobby
          view={view}
          act={act}
          onStart={() => {
            unlockAudio();
            void act({ type: 'start' });
          }}
        />
        <ReportBug
          from="tv"
          code={view.code}
          big
          label="🐞 Reportar error"
          className="absolute bottom-3 left-4 z-20 text-sm text-muted underline underline-offset-4 opacity-70 hover:opacity-100"
          context={() => tvContext(view)}
        />
      </Screen>
    );
  }

  if (!unlocked) {
    return (
      <Screen>
        <button onClick={unlockAudio} className="flex flex-1 flex-col items-center justify-center gap-6">
          <span className="btn-primary px-14 py-8 font-display text-5xl">▶ Continuar</span>
          <span className="text-xl text-muted">Toca para reactivar el sonido y seguir la fiesta</span>
        </button>
      </Screen>
    );
  }

  const missing = roundMissing(view);

  if (view.status === 'ended') {
    const prizes = awards(view.history, view.settings.ratingsEnabled);
    return (
      <Screen dance={musicOn}>
        <ScaleToFit className="flex-1">
        <div className="flex flex-col items-center justify-center gap-8 p-10 text-center">
          <p className="pop-in font-display text-[clamp(3rem,7vw,7rem)] font-extrabold leading-none">
            <span className="title-gold">¡Gracias por cantar!</span> <span className="beat-tilt">🎤</span>
          </p>
          <p className="stamp stamp-pink mb-2 text-[clamp(2rem,3.5vw,3.5rem)]">{prizes.length > 0 ? 'Los premios de la noche' : 'Así quedó la noche'}</p>
          <div className="w-full max-w-6xl text-left">{prizes.length > 0 ? <AwardsBoard awards={prizes} /> : <TopBoard view={view} />}</div>
          <div className="flex items-center gap-8">
            <TakeHomeQR code={view.code} />
            <Link href="/" className="btn-primary px-8 py-4 text-2xl">
              🎉 Nueva fiesta
            </Link>
          </div>
        </div>
        </ScaleToFit>
      </Screen>
    );
  }

  const singer = view.participants.find((p) => p.id === view.turn?.participantId);
  const elapsed = clock.now - clock.seenAt;

  return (
    <Screen view={view} dance={musicOn && view.status !== 'celebrating'}>
      <JoinCheer view={view} getAudio={getAudio} unlocked={unlocked} />
      <HostControls view={view} act={act} />
      <FailureNotice view={view} />
      {view.paused && view.status !== 'singing' && (
        <div className="absolute left-1/2 top-6 z-20 -translate-x-1/2 rounded-full bg-amber px-6 py-2 text-xl font-bold text-stage">⏸ En pausa</div>
      )}

      {/* Cada vista de la tele se ajusta al espacio que haya: nunca se sale de la pantalla. */}
      {view.status === 'spinning' && (
        <ScaleToFit className="flex-1">{view.turn!.lastOfRound ? <LastOfRound view={view} /> : <Roulette key={view.turn!.id} view={view} />}</ScaleToFit>
      )}
      {view.status === 'countdown' && (
        <ScaleToFit className="flex-1">
          <Countdown view={view} remainingMs={view.countdownSeconds * 1000 - elapsed} />
        </ScaleToFit>
      )}
      {(view.status === 'singing' || view.status === 'celebrating') && view.turn?.song && (
        // El video sigue montado al empezar los aplausos: baja el volumen y se desvanece hacia el "¡Bravo!".
        <div className="relative flex-1">
          <div className={`absolute inset-0 transition-opacity duration-[3000ms] ${view.status === 'celebrating' ? 'opacity-0' : 'opacity-100'}`}>
            <Player
              key={`${view.turn.id}|${view.turn.restarts ?? 0}`}
              videoId={view.turn.song.videoId}
              start={startAt(!!view.turn.fromStart)}
              paused={view.paused}
              fadingOut={view.status === 'celebrating'}
              onEnded={() => act({ type: 'songEnded', turnId: view.turn!.id })}
              onFailed={() => act({ type: 'videoFailed', turnId: view.turn!.id })}
            />
          </div>
          {view.status === 'singing' && (
            <>
              {/* El video se queda con los movimientos del mouse: esta franja invisible deja que aparezcan los controles. */}
              <div className="absolute inset-x-0 top-0 z-20 h-28" aria-hidden />
              {view.turn.song.dedication && (
                <div className="pointer-events-none absolute left-4 top-16 z-20 max-w-[40vw] rounded-3xl bg-black/60 px-7 py-4 font-display text-[clamp(1.6rem,2.8vw,3rem)] font-extrabold leading-tight text-amber opacity-90 backdrop-blur">
                  🎁 {view.turn.song.dedication}
                </div>
              )}
              <FloatingReactions key={view.turn.id} recent={view.turn.recent} subscribe={subscribeReactions} />
              <StatusBar view={view} overlay />
            </>
          )}
          {view.status === 'celebrating' && (
            <div className="absolute inset-0 z-20 flex flex-col bg-stage">
              <Celebration
                name={singers({ ...view.turn, singerName: view.turn.singerName || singer?.name || '' })}
                song={view.turn.song.title}
                reactions={view.turn.reactions}
                fans={view.turn.fans}
                rating={view.settings.ratingsEnabled && view.turn.ratingCount > 0 ? { avg: view.turn.ratingAvg!, count: view.turn.ratingCount } : null}
                leader={tops(historyWithCurrent(view), false).topPeople[0] ?? null}
                top={<TopBoard view={view} wide />}
                dance={view.settings.waitingMusic}
              />
            </div>
          )}
        </div>
      )}
      {view.status === 'celebrating' && !view.turn?.song && (
        <Celebration name={view.turn?.singerName ?? ''} reactions={0} rating={null} leader={null} top={<TopBoard view={view} wide />} dance={view.settings.waitingMusic} />
      )}
      {view.status === 'choosing' && view.turn?.changing && (
        <ScaleToFit className="flex-1">
        <div className="flex flex-col items-center justify-center gap-8 p-10 text-center">
          <p className="pop-in stamp text-[clamp(2.5rem,4.5vw,4.5rem)]">
            🔄 ¡Cambio de canción! <span className="beat-tilt">🎶</span>
          </p>
          <p className="pop-in font-display text-[clamp(3rem,9vw,9rem)] font-black leading-[0.95]">
            <span className="beat title-gold inline-block">{view.turn.singerName}</span>
          </p>
          <p className="text-3xl text-ink/90">está eligiendo otra… ¡ahorita entra!</p>
          <p className="text-2xl text-muted">Mientras, a bailar un ratito 💃🕺</p>
        </div>
        </ScaleToFit>
      )}
      {view.status === 'choosing' && view.turn && !view.turn.changing && (
        <ScaleToFit className="flex-1">
        <div className="flex flex-col items-center justify-center gap-8 p-10 text-center">
          <p className="stamp text-[clamp(2.5rem,4.5vw,4.5rem)]">Le toca a</p>
          <p className="pop-in font-display text-[clamp(3rem,9vw,9rem)] font-black leading-[0.95]">
            <span className="beat title-gold inline-block">{view.turn.singerName}</span>
          </p>
          <p className="font-display text-5xl font-bold">
            ¡Elige tu canción! <span className="beat-tilt">🎤</span>
          </p>
          <p className="text-2xl text-muted">Todos esperamos… apártala desde tu cel (o que el admin te ayude)</p>
        </div>
        </ScaleToFit>
      )}
      {view.status === 'waiting' && (
        <div className="flex min-h-0 flex-1 flex-col gap-[2vh] px-[3vw] pb-[2vh] pt-[4vh]">
          <div className="shrink-0 text-center">
            {missing.length > 2 ? (
              <p className="beat font-display text-[clamp(2.5rem,5vw,6rem)] font-extrabold leading-none">
                ¡Faltan <span className="title-gold">{missing.length}</span> por cantar! <span className="beat-tilt">🎤</span>
              </p>
            ) : missing.length > 0 ? (
              <p className="beat font-display text-[clamp(2.5rem,5vw,6rem)] font-extrabold leading-none">
                ¡Falta que cante <span className="title-gold">{missing.join(' y ')}</span>! <span className="beat-tilt">🎤</span>
              </p>
            ) : (
              <p className="beat font-display text-[clamp(2.5rem,5vw,6rem)] font-extrabold leading-none">
                Esperando canciones… <span className="beat-tilt">🎤</span>
              </p>
            )}
            <p className="mt-[1vh] text-[clamp(1.2rem,2vw,2.2rem)] text-muted">
              Escaneen el código y aparten una canción <span className="dance-icon">🎵</span>
            </p>
            {missing.length === 0 && view.reminder.length > 0 && (
              <p className="mt-[0.5vh] text-[clamp(1.2rem,2vw,2.2rem)] font-bold text-cyan">
                ¡{view.reminder.join(', ')}, elijan canción! <span className="dance-icon" style={{ ['--tilt' as string]: '16deg' }}>👉</span>
              </p>
            )}
          </div>
          <div className="flex min-h-0 flex-1 gap-[3vw]">
            <div className="flex min-w-0 flex-1 flex-col">
              <DancingNames view={view} highlight={missing.length > 0 ? missing : view.reminder} />
            </div>
            {view.history.some((p) => !p.skipped) && (
              <FitBox className="w-[38vw] shrink-0 text-left" min={10} max={42}>
                <TopBoard view={view} big />
              </FitBox>
            )}
          </div>
        </div>
      )}

      {view.status !== 'singing' && view.status !== 'celebrating' && <StatusBar view={view} />}
    </Screen>
  );
}

function Screen({ children, view, dance }: { children: React.ReactNode; view?: PartyView; dance?: boolean }) {
  return (
    <main className="relative isolate flex h-dvh flex-col overflow-hidden">
      <StageBackdrop />
      <LanWarning />
      {view && <AddedNotice adds={view.recentAdds} low={view.status === 'singing' || view.status === 'countdown'} />}
      {dance && <Dance />}
      {children}
    </main>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return <main className="flex flex-1 items-center justify-center p-10 text-center text-2xl text-muted">{children}</main>;
}

/** Quienes faltan por cantar en esta ronda (la ronda los espera). Vacío si la ronda no ha empezado. */
function roundMissing(view: PartyView): string[] {
  if (view.sungThisRound.length === 0) return [];
  return view.participants.filter((p) => !p.postponed && !view.sungThisRound.includes(p.id)).map((p) => p.name);
}
