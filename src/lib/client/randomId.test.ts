import { describe, expect, it } from 'vitest';
import { randomId } from './randomId';

describe('randomId', () => {
  it('works without crypto.randomUUID (plain http on the local network)', () => {
    const insecure = { getRandomValues: crypto.getRandomValues.bind(crypto) } as Crypto;
    const id = randomId(insecure);
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(randomId(insecure)).not.toBe(id);
  });

  it('uses randomUUID when available', () => {
    expect(randomId(crypto)).toMatch(/^[0-9a-f-]{36}$/);
  });
});
