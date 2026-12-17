'use client';

import { useRouter } from 'next/navigation';
import { Brand } from '@/components/stage/Brand';
import { useState, useSyncExternalStore } from 'react';
import { useWaitingMusic } from '@/lib/sound/useWaitingMusic';
import { Dance } from './tv/[code]/Dance';
import { StageBackdrop } from '@/components/stage/StageBackdrop';
import { ScaleToFit } from './tv/[code]/ScaleToFit';
import { api } from '@/lib/client/api';
import { setHostKey } from '@/lib/client/identity';

const noop = () => () => {};
const PARTY_KEY_STORE = 'karaoke:partyKey';
/** Solo en computadora (con mouse): en el cel la gente entra a escribir el código, ahí no suena. */
const useFinePointer = () =>
  useSyncExternalStore(
    noop,
    () => window.matchMedia('(pointer: fine)').matches,
    () => false,
  );

export default function Home() {
  const router = useRouter();
  const desktop = useFinePointer();
  useWaitingMusic(desktop);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  // Beta cerrada: la clave para crear fiestas se pide una vez y se queda guardada en esta compu.
  const [askKey, setAskKey] = useState(false);
  const [partyKey, setPartyKey] = useState('');

  async function create() {
    setBusy(true);
    setError('');
    const typed = partyKey.trim();
    const key = typed || localStorage.getItem(PARTY_KEY_STORE) || undefined;
    try {
      const party = await api.createParty(key);
      if (key) localStorage.setItem(PARTY_KEY_STORE, key);
      setHostKey(party.code, party.hostKey);
      router.push(`/tv/${party.code}`);
    } catch (e) {
      if (e instanceof Error && e.message === 'need_key') {
        localStorage.removeItem(PARTY_KEY_STORE);
        setAskKey(true);
        if (typed) setError('Esa clave no es. Revisa y vuelve a intentar.');
      } else {
        setError('No se pudo crear la fiesta. Intenta de nuevo.');
      }
      setBusy(false);
    }
  }

  const backdrop = (
    <div className="pointer-events-none fixed inset-0 isolate -z-10">
      <StageBackdrop rays />
      {desktop && <Dance />}
    </div>
  );
  const content = (
    <>
      <div>
        <p className="mb-5 font-display text-xl font-bold text-amber">
          <span className="beat-tilt">🎤</span> Karaoke en familia
        </p>
        <h1 className="beat text-6xl sm:text-8xl">
          <Brand />
        </h1>
        <p className="mt-6 max-w-xl text-xl text-muted">
          Abre la fiesta en la pantalla grande. Todos se unen con su celular, apartan canciones y la ruleta decide quién canta.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="panel flex flex-col gap-4 p-6">
          <h2 className="font-display text-2xl font-bold">En la pantalla grande</h2>
          <p className="text-muted">Úsalo en la laptop conectada a la tele.</p>
          <form
            className="mt-auto flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            {askKey && (
              <label className="flex flex-col gap-2">
                <span className="text-sm text-amber">🔒 Estamos en beta: escribe la clave para crear fiestas</span>
                <input
                  className="field"
                  type="password"
                  autoFocus
                  autoComplete="current-password"
                  placeholder="Clave"
                  value={partyKey}
                  onChange={(e) => setPartyKey(e.target.value)}
                />
              </label>
            )}
            <button className="btn-primary text-lg" disabled={busy || (askKey && !partyKey.trim())}>
              {busy ? 'Creando…' : 'Crear fiesta'}
            </button>
          </form>
          {error && <p className="text-sm text-pink">{error}</p>}
        </section>

        <form
          className="panel flex flex-col gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim().length === 4) router.push(`/s/${code.trim().toUpperCase()}`);
          }}
        >
          <h2 className="font-display text-2xl font-bold">Desde tu celular</h2>
          <p className="text-muted">Escanea el QR de la pantalla o escribe el código.</p>
          <input
            className="field text-center font-mono text-2xl uppercase tracking-[0.4em]"
            maxLength={4}
            placeholder="ABCD"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button className="btn-ghost text-lg" disabled={code.trim().length !== 4}>
            Unirme
          </button>
        </form>
      </div>
    </>
  );

  // En la laptop de la tele todo cabe en la pantalla (sin scroll); en el cel se hace scroll normal.
  if (desktop) {
    return (
      <main className="relative h-dvh w-full">
        {backdrop}
        <ScaleToFit className="h-full">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-12 px-6 py-10">{content}</div>
        </ScaleToFit>
      </main>
    );
  }
  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-12 px-6 py-16">
      {backdrop}
      {content}
    </main>
  );
}
