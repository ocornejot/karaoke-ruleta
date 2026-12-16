import { describe, expect, it } from 'vitest';
import { generateCode, hashHostKey, newHostKey } from './ids';

describe('generateCode', () => {
  it('4 letras sin I, L ni O', () => {
    let i = 0;
    const values = [0, 0.3, 0.6, 0.999];
    const code = generateCode(() => values[i++ % 4]);
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
    for (let k = 0; k < 200; k++) expect(generateCode(Math.random)).not.toMatch(/[ILO]/);
  });
});

describe('host key', () => {
  it('hash SHA-256 hex', async () => {
    expect(await hashHostKey('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('llaves nuevas son distintas y largas', () => {
    const a = newHostKey();
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).not.toBe(newHostKey());
  });
});
