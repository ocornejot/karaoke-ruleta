import type { PartyAction } from '../party/types';
import { canCreateParty } from './access';
import { addSong, createParty, dispatch, getView, revalidateUpcoming, searchCatalog, type Deps } from './service';

const STATUS: Record<string, number> = { need_key: 401, forbidden: 403, not_found: 404, stale: 409, ended: 409, network: 502 };

function error(code: string): Response {
  return Response.json({ error: code }, { status: STATUS[code] ?? 400 });
}

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** Handlers HTTP delgados sobre el servicio; reciben dependencias para poder probarlos. */
export function makeHandlers(getDeps: () => Deps, env: { NODE_ENV?: string; PARTY_KEY?: string } = process.env) {
  return {
    async create(req?: Request): Promise<Response> {
      if (!canCreateParty(req?.headers.get('x-party-key'), env)) return error('need_key');
      return Response.json(await createParty(getDeps()));
    },

    async view(req: Request, code: string): Promise<Response> {
      const device = new URL(req.url).searchParams.get('device');
      const view = await getView(getDeps(), code, device);
      return view ? Response.json({ view }) : error('not_found');
    },

    async action(req: Request, code: string): Promise<Response> {
      const body = await readJson(req);
      const action = body?.action as PartyAction | undefined;
      if (!body || !action || typeof action.type !== 'string') return error('invalid');
      const deps = getDeps();
      const deviceId = str(body.deviceId);
      const result = await dispatch(deps, code, action, { hostKey: str(body.hostKey), deviceId });
      if (!result.ok) return error(result.error);
      return Response.json({ view: await getView(deps, code, deviceId ?? null) });
    },

    async songs(req: Request, code: string): Promise<Response> {
      const body = await readJson(req);
      const participantId = str(body?.participantId);
      if (!body || !participantId) return error('invalid');
      const deps = getDeps();
      const deviceId = str(body.deviceId);
      const result = await addSong(deps, code, { deviceId, hostKey: str(body.hostKey) }, {
        participantId,
        link: str(body.link),
        videoId: str(body.videoId),
        dedication: str(body.dedication),
        partnerId: str(body.partnerId),
      });
      if (!result.ok) return error(result.error);
      return Response.json({ view: await getView(deps, code, deviceId ?? null) });
    },

    async revalidate(req: Request, code: string): Promise<Response> {
      const body = await readJson(req);
      const hostKey = str(body?.hostKey);
      if (!hostKey) return error('forbidden');
      await revalidateUpcoming(getDeps(), code, hostKey);
      return Response.json({ ok: true });
    },

    async catalog(req: Request): Promise<Response> {
      const q = new URL(req.url).searchParams.get('q') ?? '';
      return Response.json({ results: await searchCatalog(getDeps(), q) });
    },
  };
}
