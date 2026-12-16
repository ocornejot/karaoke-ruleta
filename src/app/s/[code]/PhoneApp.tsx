'use client';

import { useCallback, useState } from 'react';
import { api, ERROR_TEXT } from '@/lib/client/api';
import { useDeviceId } from '@/lib/client/useDeviceId';
import { useParty } from '@/lib/client/useParty';
import type { PartyAction } from '@/lib/party/types';
import { AdminPanel } from './AdminPanel';
import { FailureBanner } from './FailureBanner';
import { JoinForm } from './JoinForm';
import { LiveStage } from './LiveStage';
import { MyQueue } from './MyQueue';
import { SongPicker } from './SongPicker';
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

  if (error === 'not_found') return <Centered>No encontramos la fiesta <b>{code}</b>. Revisa el código.</Centered>;
  if (!view || !deviceId) return <Centered>Cargando fiesta…</Centered>;

  const mine = view.participants.filter((p) => view.mine.includes(p.id));
  const current =
    selected === ADMIN_TAB && view.amAdmin ? ADMIN_TAB : selected === TOP_TAB ? TOP_TAB : (mine.find((p) => p.id === selected)?.id ?? mine[0]?.id);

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
      </Shell>
    );
  }

  const me = mine.find((p) => p.id === current);

  return (
    <Shell code={code} toast={toast}>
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
        <button
          onClick={() => setSelected(TOP_TAB)}
          className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${current === TOP_TAB ? 'bg-cyan text-stage' : 'bg-cyan/15 text-cyan'}`}
        >
          🏆 Top
        </button>
        {view.amAdmin && (
          <button
            onClick={() => setSelected(ADMIN_TAB)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${current === ADMIN_TAB ? 'bg-amber text-stage' : 'bg-amber/20 text-amber'}`}
          >
            ⚙︎ Administrar
          </button>
        )}
      </nav>

      <LiveStage view={view} act={act} quiet={quiet} />

      {current === ADMIN_TAB ? (
        <AdminPanel view={view} act={act} />
      ) : current === TOP_TAB ? (
        <TopTab view={view} />
      ) : (
        me && (
          <>
            <TurnBanner view={view} participantId={me.id} />
            <FailureBanner view={view} participantId={me.id} act={act} />
            <SongPicker
              full={me.queue.length >= 10}
              onAdd={async (input) => {
                const r = await api.addSong(code, { participantId: me.id, deviceId, ...input });
                if (r.ok) {
                  setView(r.view);
                  say('¡Apartada! 🎤', true);
                } else say(ERROR_TEXT[r.error] ?? ERROR_TEXT.invalid);
                return r.ok;
              }}
            />
            <MyQueue participant={me} act={act} />
            <UpNextList view={view} />
          </>
        )
      )}
    </Shell>
  );
}

function Shell({ code, toast, children }: { code: string; toast: { text: string; good?: boolean } | null; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-24 pt-5">
      <header className="flex items-baseline justify-between">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          Karaoke <span className="text-pink">Ruleta</span>
        </h1>
        <span className="rounded-lg bg-white/10 px-2 py-1 font-mono text-sm tracking-widest text-muted">{code}</span>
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
