import { describe, expect, it } from 'vitest';
import { titleParts } from './artist';

describe('titleParts', () => {
  it('splits on dashes or bars and drops karaoke noise', () => {
    expect(titleParts('Vicente Fernandez - Hermoso Cariño (Versión Karaoke)')).toEqual(['Vicente Fernandez', 'Hermoso Cariño']);
    expect(titleParts('Hermoso Cariño - Vicente Fernandez | Karaoke')).toEqual(['Hermoso Cariño', 'Vicente Fernandez']);
    expect(titleParts('Luis Miguel | La Incondicional [Karaoke]')).toEqual(['Luis Miguel', 'La Incondicional']);
  });

  it('drops parts that are only filler words', () => {
    expect(titleParts('Karaoke - Juan Gabriel - Hasta Que Te Conocí')).toEqual(['Juan Gabriel', 'Hasta Que Te Conocí']);
    expect(titleParts('Amor Eterno - Rocío Dúrcal - Pista con letra')).toEqual(['Amor Eterno', 'Rocío Dúrcal']);
  });

  it('without a separator returns the cleaned title alone', () => {
    expect(titleParts('La Bikina (Karaoke)')).toEqual(['La Bikina']);
    expect(titleParts('   ')).toEqual([]);
  });
});
