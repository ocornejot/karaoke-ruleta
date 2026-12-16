'use client';

import { useState } from 'react';

export function JoinForm({ onJoin, onCancel, first }: { onJoin: (name: string) => Promise<unknown>; onCancel?: () => void; first: boolean }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="flex flex-col gap-4 rounded-3xl bg-card p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        await onJoin(name.trim());
        setBusy(false);
      }}
    >
      <h2 className="font-display text-3xl font-bold leading-tight">{first ? '¿Cómo te llamas?' : '¿Quién más va a cantar?'}</h2>
      <p className="text-muted">
        {first ? 'Así te va a nombrar la ruleta.' : 'Puedes prestarle tu celular: cada quien tiene su propia lista.'}
      </p>
      <input className="field text-lg" autoFocus maxLength={30} placeholder="Ej. Tía Carmen" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn-primary text-lg" disabled={busy || !name.trim()}>
        {first ? 'Entrar a la fiesta' : 'Agregar'}
      </button>
      {onCancel && (
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      )}
    </form>
  );
}
