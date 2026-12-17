import { checkVideo } from '@/lib/youtube/oembed';

/** Revisa un video al pegarlo: título para la vista previa y aviso inmediato si está bloqueado. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return Response.json({ ok: false, reason: 'not_found' });
  return Response.json(await checkVideo(id));
}
