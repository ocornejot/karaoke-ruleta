import { describe, expect, it } from 'vitest';
import { parseYouTubeId } from './parse';

const ID = 'dQw4w9WgXcQ';

describe('parseYouTubeId', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, ID],
    [`https://youtube.com/watch?v=${ID}&list=PL123&index=4`, ID],
    [`https://m.youtube.com/watch?v=${ID}&t=42s`, ID],
    [`https://youtu.be/${ID}?si=abcDEF`, ID],
    [`https://www.youtube.com/shorts/${ID}`, ID],
    [`https://www.youtube.com/embed/${ID}`, ID],
    [`https://www.youtube.com/live/${ID}`, ID],
    [`https://music.youtube.com/watch?v=${ID}`, ID],
    [`  ${ID}  `, ID],
    [`Mira este karaoke 🎤 https://youtu.be/${ID}?si=x`, ID],
  ])('extrae id de %s', (input, out) => {
    expect(parseYouTubeId(input)).toBe(out);
  });

  it.each([
    '',
    'hola',
    'https://www.youtube.com/@canal',
    'https://vimeo.com/123',
    'https://www.youtube.com/watch?v=corto',
    'https://example.com/watch?v=' + ID,
  ])('rechaza %s', (input) => {
    expect(parseYouTubeId(input)).toBeNull();
  });
});
