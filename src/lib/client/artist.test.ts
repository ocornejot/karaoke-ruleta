import { describe, expect, it } from 'vitest';
import { artistFromTitle } from './artist';

describe('artistFromTitle', () => {
  it('takes what comes before the dash and drops karaoke noise', () => {
    expect(artistFromTitle('Vicente Fernandez - Hermoso Cariño (Versión Karaoke)')).toBe('Vicente Fernandez');
    expect(artistFromTitle('KARAOKE Juan Gabriel – Hasta Que Te Conocí')).toBe('Juan Gabriel');
    expect(artistFromTitle('Luis Miguel | La Incondicional [Karaoke]')).toBe('Luis Miguel');
  });

  it('without a separator returns the cleaned title', () => {
    expect(artistFromTitle('La Bikina (Karaoke)')).toBe('La Bikina');
    expect(artistFromTitle('   ')).toBe('');
  });
});
