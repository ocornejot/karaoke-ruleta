import { handlers } from '@/lib/server/routes';

export async function POST(req: Request, ctx: RouteContext<'/api/parties/[code]/revalidate'>) {
  return handlers.revalidate(req, (await ctx.params).code);
}
