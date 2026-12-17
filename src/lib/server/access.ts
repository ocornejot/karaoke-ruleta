import { timingSafeEqual } from 'node:crypto';

type Env = { NODE_ENV?: string; PARTY_KEY?: string };

/**
 * Beta cerrada: solo quien tenga la clave (PARTY_KEY) puede crear fiestas. Los celulares no la necesitan:
 * entran a una fiesta ya creada con su código. En internet, si la clave no está configurada, nadie crea
 * fiestas (cerrado por olvido, no abierto). En la compu (desarrollo y pruebas) sin clave, abierto.
 */
export function canCreateParty(given: string | null | undefined, env: Env = process.env): boolean {
  const need = env.PARTY_KEY?.trim();
  if (!need) return env.NODE_ENV !== 'production';
  const a = Buffer.from((given ?? '').trim());
  const b = Buffer.from(need);
  return a.length === b.length && timingSafeEqual(a, b);
}
