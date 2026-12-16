import { handlers } from '@/lib/server/routes';

export async function GET(req: Request, ctx: RouteContext<'/api/parties/[code]'>) {
  return handlers.view(req, (await ctx.params).code);
}
