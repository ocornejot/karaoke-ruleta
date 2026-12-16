import { describe, expect, it } from 'vitest';
import { isLanTv, joinOrigin } from './joinOrigin';

describe('joinOrigin', () => {
  it('swaps localhost for the LAN IP so phones can open the QR', () => {
    expect(joinOrigin('http://localhost:3000', '192.168.68.107')).toBe('http://192.168.68.107:3000');
    expect(joinOrigin('http://127.0.0.1:3000', '192.168.68.107')).toBe('http://192.168.68.107:3000');
  });

  it('keeps real domains and missing LAN hosts as they are', () => {
    expect(joinOrigin('https://karaoke.vercel.app', '192.168.68.107')).toBe('https://karaoke.vercel.app');
    expect(joinOrigin('http://localhost:3000', '')).toBe('http://localhost:3000');
  });
});

describe('isLanTv', () => {
  it('is true only when the TV is opened with this machine LAN IP', () => {
    expect(isLanTv('192.168.68.107', '192.168.68.107')).toBe(true);
    expect(isLanTv('localhost', '192.168.68.107')).toBe(false);
    expect(isLanTv('karaoke.vercel.app', '')).toBe(false);
    expect(isLanTv('', '')).toBe(false);
  });
});
