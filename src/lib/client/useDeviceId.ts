'use client';

import { useSyncExternalStore } from 'react';
import { getDeviceId } from './identity';

const noop = () => () => {};

/** deviceId del navegador (null durante el render del servidor). */
export function useDeviceId(): string | null {
  return useSyncExternalStore(noop, getDeviceId, () => null);
}
