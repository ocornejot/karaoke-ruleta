// crypto.randomUUID solo existe en páginas seguras (https o localhost).
// En http://192.168.x.x (pruebas con celulares en la red local) hay que usar getRandomValues.
export function randomId(c: Crypto = crypto): string {
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = c.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
