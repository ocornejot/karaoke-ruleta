'use client';

import { useCallback, useEffect, useState } from 'react';
import { Brand } from '@/components/stage/Brand';
import { Crowd } from '@/components/stage/Crowd';
import { ReportBug } from '@/components/ReportBug';
import { installErrorLog } from '@/lib/client/errorLog';
import { api, ERROR_TEXT } from '@/lib/client/api';
import { useDeviceId } from '@/lib/client/useDeviceId';
import { useParty } from '@/lib/client/useParty';
import { takenBy } from '@/lib/party/taken';
import type { PartyAction } from '@/lib/party/types';
import { AddedToast } from './AddedToast';
import { AdminPanel } from './AdminPanel';
import { DuetInvites } from './DuetInvites';
import { FailureBanner } from './FailureBanner';
import { JoinForm } from './JoinForm';
import { LiveStage } from './LiveStage';
import { ShareSummary } from './ShareSummary';
import { MyQueue } from './MyQueue';
import { SongPicker } from './SongPicker';
import { SungList } from './SungList';
import { TopTab } from './TopTab';
import { TurnBanner } from './TurnBanner';
import { UpNextList } from './UpNextList';

const ADMIN_TAB = '__admin__';
const TOP_TAB = '__top__';

export function PhoneApp({ code }: { code: string }) {
  const deviceId = useDeviceId();
  const { view, error, setView } = useParty(code, deviceId);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ text: string; good?: boolean } | null>(null);
  // "Más de este cantante": es de quien lo tocó; al cambiar de participante no se le pasa al otro.
  const [search, setSearch] = useState<{ q: string; n: number; for: string } | undefined>(undefined);

  useEffect(installErrorLog, []);

  const say = useCallback((text: string, good = false) => {
    setToast({ text, good });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const act = useCallback(
    async (action: PartyAction) => {
      const r = await api.action(code, action, { deviceId });
      if (r.ok) setView(r.view);
      else say(ERROR_TEXT[r.error] ?? ERROR_TEXT.invalid);
      return r.ok;
    },
    [code, deviceId, setView, say],
  );

  // Para reacciones: sin avisos de error (si la canción ya terminó, no pasa nada).
  const quiet = useCallback(
    (action: PartyAction) => {
      void api.action(code, action, { deviceId }).then((r) => {
        if (r.ok) setView(r.view);
      });
    },
    [code, deviceId, setView],
  );

  /** "🐞 Reportar un error" al final de cada pantalla, con lo que se sabe de la fiesta. */
  const bug = (name?: string) => (
    <ReportBug
      from="cel"
      code={code}
      name={name}
      className="mx-auto mt-2 text-sm text-muted underline underline-offset-4"
      context={() => ({
        status: view?.status ?? 'cargando',
        round: view?.round ?? 0,
        turn: view?.turn?.singerName ?? null,
        song: view?.turn?.song?.title ?? null,
        participants: view?.participants.length ?? 0,
        mine: view ? view.participants.filter((p) => view.mine.includes(p.id)).map((p) => p.name) : [],
        admin: view?.amAdmin ?? false,
      })}
    />
  );

  if (error === 'not_found') return <Centered>No encontramos la fiesta <b>{code}</b>. Revisa el código.</Centered>;
  if (!view || !deviceId) return <Centered>Cargando fiesta…</Centered>;

  if (view.status === 'ended') {
    return (
      <Shell code={code} toast={toast}>
        <div className="flex flex-col gap-2 panel p-5 text-center">
          <p className="font-display text-3xl font-extrabold">🏁 La fiesta terminó</p>
          <p className="text-muted">¡Gracias por cantar! Así quedó la noche:</p>
        </div>
        <ShareSummary view={view} />
        <TopTab view={view} />
        {bug()}
      </Shell>
    );
  }

  const mine = view.participants.filter((p) => view.mine.includes(p.id));
  // Si la ruleta (modo parejo) escogió a alguien de este cel sin canción, abre su pestaña.
  const chooser = view.status === 'choosing' && view.turn && view.mine.includes(view.turn.participantId) ? view.turn.participantId : null;
  const current = chooser
    ? chooser
    : selected === ADMIN_TAB && view.amAdmin
      ? ADMIN_TAB
      : selected === TOP_TAB
        ? TOP_TAB
        : (mine.find((p) => p.id === selected)?.id ?? mine[0]?.id);

  async function join(name: string) {
    const before = new Set(view!.mine);
    const r = await api.action(code, { type: 'join', name }, { deviceId });
    if (!r.ok) return say(ERROR_TEXT[r.error] ?? ERROR_TEXT.invalid);
    setView(r.view);
    setAdding(false);
    const created = r.view.mine.find((id) => !before.has(id));
    if (created) setSelected(created);
  }

  if (mine.length === 0 || adding) {
    return (
      <Shell code={code} toast={toast}>
        <JoinForm onJoin={join} onCancel={mine.length > 0 ? () => setAdding(false) : undefined} first={mine.length === 0} />
        {bug()}
      </Shell>
    );
  }

  const me = mine.find((p) => p.id === current);
  const choosingNow = !!me && view.status === 'choosing' && view.turn?.participantId === me.id;

  const actions = (
    <>
      <button
        onClick={() => setSelected(TOP_TAB)}
        className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold ${current === TOP_TAB ? 'bg-cyan text-stage' : 'bg-cyan/15 text-cyan'}`}
      >
        🏆 Top
      </button>
      {view.amAdmin && (
        <button
          onClick={() => setSelected(ADMIN_TAB)}
          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold ${current === ADMIN_TAB ? 'bg-amber text-stage' : 'bg-amber/20 text-amber'}`}
        >
          ⚙︎ Admin
        </button>
      )}
    </>
  );

  return (
    <Shell code={code} toast={toast} actions={actions}>
      <AddedToast view={view} />
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {mine.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${p.id === current ? 'bg-ink text-stage' : 'bg-white/10'}`}
          >
            {p.name}
          </button>
        ))}
        <button onClick={() => setAdding(true)} className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm text-muted">
          ＋ Agregar otro participante
        </button>
      </nav>

      <LiveStage view={view} act={act} quiet={quiet} meId={me?.id} />

      {current === ADMIN_TAB ? (
        <AdminPanel
          view={view}
          act={act}
          addFor={async (participantId, input) => {
            const r = await api.addSong(code, { participantId, deviceId, ...input });
            if (r.ok) {
              setView(r.view);
              say('¡Apartada! 🎤', true);
            } else say(ERROR_TEXT[r.error] ?? ERROR_TEXT.invalid);
            return r.ok;
          }}
        />
      ) : current === TOP_TAB ? (
        <TopTab view={view} />
      ) : (
        me && (
          <>
            <TurnBanner view={view} participantId={me.id} />
            <FailureBanner view={view} participantId={me.id} act={act} />
            <DuetInvites view={view} participantId={me.id} />
            {choosingNow && me.queue.some((q) => !q.invalid) && <MyQueue participant={me} act={act} title="Elige una de tus canciones" choosing />}
            <SongPicker
              // Cada participante tiene su propia búsqueda: al cambiar de pestaña se arma de nuevo con la suya.
              key={me.id}
              search={search?.for === me.id ? search : undefined}
              partners={view.participants.filter((p) => p.id !== me.id).map((p) => ({ id: p.id, name: p.name }))}
              full={me.queue.length >= 10}
              taken={(videoId) => takenBy(view, videoId)}
              meId={me.id}
              onAdd={async (input) => {
                const r = await api.addSong(code, { participantId: me.id, deviceId, ...input });
                if (r.ok) {
                  setView(r.view);
                  say('¡Apartada! 🎤', true);
                } else say(ERROR_TEXT[r.error] ?? ERROR_TEXT.invalid);
                return r.ok;
              }}
            />
            {!(choosingNow && me.queue.some((q) => !q.invalid)) && <MyQueue participant={me} act={act} />}
            <SungList view={view} participantId={me.id} onSearch={(q) => setSearch((cur) => ({ q, n: (cur?.n ?? 0) + 1, for: me.id }))} />
            <UpNextList view={view} />
          </>
        )
      )}
      {bug(me?.name ?? mine[0]?.name)}
    </Shell>
  );
}

function Shell({
  code,
  toast,
  actions,
  children,
}: {
  code: string;
  toast: { text: string; good?: boolean } | null;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="phone mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-4 pb-28">
      <div className="phone-crowd" aria-hidden>
        <Crowd lights={false} />
      </div>
      <header className="sticky top-0 z-40 -mx-4 flex items-center gap-2 border-b border-white/5 bg-stage/80 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-lg">
        <h1 className="min-w-0 flex-1 whitespace-nowrap text-[1.15rem]">
          <Brand />
        </h1>
        {actions}
        <span className="rounded-lg bg-white/10 px-2 py-1 font-mono text-xs tracking-widest text-muted">{code}</span>
      </header>
      {children}
      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-6 z-50 mx-auto max-w-md rounded-2xl px-4 py-3 text-center font-semibold shadow-2xl ${toast.good ? 'bg-cyan text-stage' : 'bg-pink text-white'}`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex flex-1 items-center justify-center p-8 text-center text-lg text-muted">{children}</main>;
}
