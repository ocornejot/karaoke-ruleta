import { describe, expect, it } from 'vitest';
import { pickVoice } from './voice';

const v = (name: string, lang: string) => ({ name, lang });

describe('pickVoice', () => {
  it('prefers es-MX, then Google español, then any es, else null', () => {
    expect(pickVoice([v('Samantha', 'en-US'), v('Mónica', 'es-ES'), v('Google español', 'es-ES'), v('Paulina', 'es_MX')])?.name).toBe('Paulina');
    expect(pickVoice([v('Mónica', 'es-ES'), v('Google español de Estados Unidos', 'es-US')])?.name).toBe('Google español de Estados Unidos');
    expect(pickVoice([v('Samantha', 'en-US'), v('Mónica', 'es-ES')])?.name).toBe('Mónica');
    expect(pickVoice([v('Samantha', 'en-US')])).toBeNull();
  });
});
