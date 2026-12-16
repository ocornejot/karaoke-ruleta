'use client';

import { randomId } from './randomId';

const DEVICE_KEY = 'karaoke:device';
const hostKeyName = (code: string) => `karaoke:host:${code.toUpperCase()}`;

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = randomId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function getHostKey(code: string): string | null {
  return localStorage.getItem(hostKeyName(code));
}

export function setHostKey(code: string, key: string): void {
  localStorage.setItem(hostKeyName(code), key);
}
