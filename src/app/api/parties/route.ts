import { handlers } from '@/lib/server/routes';

export function POST(req: Request) {
  return handlers.create(req);
}
