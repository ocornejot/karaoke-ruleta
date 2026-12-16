'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

export function useJoinUrl(code: string): string {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => '');
  return origin ? `${origin}/s/${code}` : '';
}
