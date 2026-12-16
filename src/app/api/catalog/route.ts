import { handlers } from '@/lib/server/routes';

export function GET(req: Request) {
  return handlers.catalog(req);
}
