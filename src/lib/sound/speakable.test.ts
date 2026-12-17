import { describe, expect, it } from 'vitest';
import { speakable } from './speakable';

describe('speakable', () => {
  it('quita emojis y deja solo lo que se puede leer', () => {
    expect(speakable('🎤 Miguel 🔥🔥')).toBe('Miguel');
    expect(speakable('Nena 👩‍❤️‍👨 y Beto 🇲🇽')).toBe('Nena y Beto');
    expect(speakable('Tía Lupé ✨⭐️')).toBe('Tía Lupé');
    expect(speakable('Ana #1')).toBe('Ana #1');
  });
  it('si solo eran emojis, no queda nada que decir', () => {
    expect(speakable('🦄🦄')).toBe('');
  });
});
