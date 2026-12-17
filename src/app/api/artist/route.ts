import { createArtistLookup } from '@/lib/server/artistLookup';

const lookup = createArtistLookup();

export async function GET(req: Request) {
  const title = (new URL(req.url).searchParams.get('title') ?? '').slice(0, 200);
  if (!title.trim()) return Response.json({ choices: [] });
  return Response.json(await lookup(title));
}
