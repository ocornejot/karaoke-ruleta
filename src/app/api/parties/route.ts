import { handlers } from '@/lib/server/routes';

export function POST() {
  return handlers.create();
}
