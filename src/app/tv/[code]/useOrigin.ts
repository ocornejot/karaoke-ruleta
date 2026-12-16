'use client';

import { useSyncExternalStore } from 'react';
import { joinOrigin } from '@/lib/client/joinOrigin';

const noop = () => () => {};
const LAN_HOST = process.env.NEXT_PUBLIC_LAN_HOST ?? '';

export function useJoinUrl(code: string): string {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => '');
  return origin ? `${joinOrigin(origin, LAN_HOST)}/s/${code}` : '';
}
