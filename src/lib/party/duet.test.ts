import { describe, expect, it } from 'vitest';
import { singers } from './duet';
import { song, turn } from './testkit';

describe('singers', () => {
  it('a solo is just the singer name', () => {
    expect(singers(turn('Ana', song('a')))).toBe('Ana');
  });
  it('a duet joins both names', () => {
    expect(singers(turn('Ana', song('a', { partnerId: 'B', partnerName: 'Beto' })))).toBe('Ana y Beto');
  });
  it('without a song (choosing) it is the singer', () => {
    expect(singers({ singerName: 'Ana', song: null })).toBe('Ana');
  });
});
