'use client';

import { useSyncExternalStore } from 'react';
import { isLanTv } from '@/lib/client/joinOrigin';

const noop = () => () => {};
const LAN_HOST = process.env.NEXT_PUBLIC_LAN_HOST ?? '';

/** Solo en pruebas locales: YouTube no reproduce si la TV se abrió con la IP de la red. */
export function LanWarning() {
  const host = useSyncExternalStore(noop, () => window.location.hostname, () => '');
  if (!isLanTv(host, LAN_HOST)) return null;
  const port = typeof window !== 'undefined' ? window.location.port : '';
  return (
    <div className="z-50 w-full bg-amber px-6 py-3 text-center text-xl font-bold text-stage">
      ⚠️ YouTube no reproduce videos en esta dirección. Abre http://localhost{port ? `:${port}` : ''} en esta computadora y crea la fiesta ahí.
    </div>
  );
}
