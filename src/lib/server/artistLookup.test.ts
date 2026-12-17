import { describe, expect, it } from 'vitest';
import { createArtistLookup, pickArtist } from './artistLookup';

const song = (artistName: string) => ({ artistName, trackName: 'x' });

describe('pickArtist', () => {
  it('returns the iTunes name of whichever part is the artist, whatever the order', () => {
    expect(pickArtist(['Vicente Fernandez', 'Hermoso Cariño'], [song('Vicente Fernández')])).toBe('Vicente Fernández');
    expect(pickArtist(['Hermoso Cariño', 'Vicente Fernandez'], [song('Vicente Fernández')])).toBe('Vicente Fernández');
  });

  it('ignores artists that match neither part', () => {
    expect(pickArtist(['Amor eterno', 'Rocio Durcal'], [song('Juan Gabriel')])).toBeNull();
    expect(pickArtist(['Amor eterno', 'Rocio Durcal'], [])).toBeNull();
  });
});

describe('createArtistLookup', () => {
  const okFetch = (artist: string) => {
    const calls: string[] = [];
    const fetchFn = async (url: string) => {
      calls.push(url);
      return new Response(JSON.stringify({ results: [song(artist)] }));
    };
    return { calls, fetchFn };
  };

  it('asks iTunes once per title (both parts as search terms) and caches the answer', async () => {
    const { calls, fetchFn } = okFetch('Rocío Dúrcal');
    const lookup = createArtistLookup(fetchFn, 0);
    expect(await lookup('Amor Eterno - Rocio Durcal (Karaoke)')).toEqual({ artist: 'Rocío Dúrcal' });
    expect(await lookup('Amor Eterno - Rocio Durcal (Karaoke)')).toEqual({ artist: 'Rocío Dúrcal' });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('itunes.apple.com/search');
    expect(new URL(calls[0]).searchParams.get('term')).toBe('Amor Eterno Rocio Durcal');
  });

  it('a title without separator is taken as the artist without asking', async () => {
    const { calls, fetchFn } = okFetch('x');
    const lookup = createArtistLookup(fetchFn, 0);
    expect(await lookup('Vicente Fernández (Karaoke)')).toEqual({ artist: 'Vicente Fernández' });
    expect(calls).toHaveLength(0);
  });

  it('when iTunes fails or does not know, returns the parts to let the person choose', async () => {
    const lookup = createArtistLookup(async () => new Response('busy', { status: 503 }), 0);
    expect(await lookup('Hermoso Cariño - Vicente Fernandez')).toEqual({ choices: ['Hermoso Cariño', 'Vicente Fernandez'] });
    const unknown = createArtistLookup(async () => new Response(JSON.stringify({ results: [] })), 0);
    expect(await unknown('Foo - Bar')).toEqual({ choices: ['Foo', 'Bar'] });
    const down = createArtistLookup(async () => {
      throw new Error('ECONNRESET');
    }, 0);
    expect(await down('Foo - Bar')).toEqual({ choices: ['Foo', 'Bar'] });
  });
});
