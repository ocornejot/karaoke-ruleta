import { handlers } from '@/lib/server/routes';

export async function POST(req: Request, ctx: RouteContext<'/api/parties/[code]/songs'>) {
  return handlers.songs(req, (await ctx.params).code);
}
