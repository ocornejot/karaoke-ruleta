'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { useWaitingMusic } from '@/lib/sound/useWaitingMusic';
import { Dance } from './tv/[code]/Dance';
import { api } from '@/lib/client/api';
import { setHostKey } from '@/lib/client/identity';

const noop = () => () => {};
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

  async function create() {
    setBusy(true);
    setError('');
    try {
      const party = await api.createParty();
      setHostKey(party.code, party.hostKey);
      router.push(`/tv/${party.code}`);
    } catch {
      setError('No se pudo crear la fiesta. Intenta de nuevo.');
      setBusy(false);
    }
  }

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-12 px-6 py-16">
      {desktop && (
        <div className="pointer-events-none fixed inset-0">
          <Dance />
        </div>
      )}
      <div>
        <p className="mb-4 text-lg uppercase tracking-[0.3em] text-amber">
          <span className="beat-tilt">🎤</span> Karaoke en familia
        </p>
        <h1 className="font-display text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl">
          Karaoke <span className="beat beat-glow inline-block text-pink">Ruleta</span>
        </h1>
        <p className="mt-6 max-w-xl text-xl text-muted">
          Abre la fiesta en la pantalla grande. Todos se unen con su celular, apartan canciones y la ruleta decide quién canta.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-3xl bg-card p-6">
          <h2 className="font-display text-2xl font-bold">En la pantalla grande</h2>
          <p className="text-muted">Úsalo en la laptop conectada a la tele.</p>
          <button className="btn-primary mt-auto text-lg" onClick={create} disabled={busy}>
            {busy ? 'Creando…' : 'Crear fiesta'}
          </button>
          {error && <p className="text-sm text-pink">{error}</p>}
        </section>

        <form
          className="flex flex-col gap-4 rounded-3xl border border-white/10 p-6"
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
    </main>
  );
}
