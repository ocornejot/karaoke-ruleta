const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateCode(rng: () => number): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += ALPHABET[Math.min(ALPHABET.length - 1, Math.floor(rng() * ALPHABET.length))];
  return code;
}

export function newHostKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Buffer.from(bytes).toString('base64url');
}

export async function hashHostKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
