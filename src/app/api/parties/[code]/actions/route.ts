import { handlers } from '@/lib/server/routes';

export async function POST(req: Request, ctx: RouteContext<'/api/parties/[code]/actions'>) {
  return handlers.action(req, (await ctx.params).code);
}
