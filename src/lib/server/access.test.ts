import { describe, expect, it } from 'vitest';
import { canCreateParty } from './access';

describe('canCreateParty (beta cerrada)', () => {
  it('con PARTY_KEY: solo con la clave exacta', () => {
    const env = { NODE_ENV: 'production', PARTY_KEY: 'tacos-2026' };
    expect(canCreateParty('tacos-2026', env)).toBe(true);
    expect(canCreateParty('tacos-2025', env)).toBe(false);
    expect(canCreateParty('', env)).toBe(false);
    expect(canCreateParty(undefined, env)).toBe(false);
    expect(canCreateParty(' tacos-2026 ', env)).toBe(true); // espacios al copiar y pegar
  });
  it('en internet sin PARTY_KEY configurada: cerrado (mejor que abierto por olvido)', () => {
    expect(canCreateParty('lo-que-sea', { NODE_ENV: 'production' })).toBe(false);
  });
  it('en la compu (desarrollo y pruebas) sin PARTY_KEY: abierto', () => {
    expect(canCreateParty(undefined, { NODE_ENV: 'development' })).toBe(true);
    expect(canCreateParty(undefined, { NODE_ENV: 'test' })).toBe(true);
  });
});
