import { generateCode, hashHostKey, newHostKey } from '../party/ids';
import { applyAction, initialState } from '../party/reducer';
import { firstValidSongIndex } from '../party/roulette';
import type { Actor, PartyAction, Reaction, Result } from '../party/types';
import { toView, type PartyView } from '../party/view';
import type { checkVideo } from '../youtube/oembed';
import { parseYouTubeId } from '../youtube/parse';
import { mutateSession, normalize, type CatalogEntry, type CatalogStore, type SessionStore } from './store';

/** Evento en tiempo real que no obliga a todos a volver a pedir la vista. */
export type PartyEvent = { name: 'reaction'; payload: { reactions: Reaction[] } };

export interface Deps {
  sessions: SessionStore;
  catalog: CatalogStore;
  /** sin evento: "la fiesta cambió" */
  notify: (code: string, event?: PartyEvent) => Promise<void>;
  checkVideo: typeof checkVideo;
  now: () => number;
  rng: () => number;
  newId: () => string;
}

export interface Creds {
  hostKey?: string;
  deviceId?: string;
}

export type SongError = 'bad_link' | 'not_embeddable' | 'not_found' | 'network';
export type AddSongResult = Result | { ok: false; error: SongError };

export async function createParty(deps: Deps): Promise<{ code: string; hostKey: string }> {
  const hostKey = newHostKey();
  const hash = await hashHostKey(hostKey);
  for (let i = 0; i < 20; i++) {
    const code = generateCode(deps.rng);
    if (await deps.sessions.create(code, hash, initialState(code, deps.now()))) return { code, hostKey };
  }
  throw new Error('No se pudo generar un código de fiesta libre');
}

export async function getView(deps: Deps, code: string, deviceId: string | null): Promise<PartyView | null> {
  const stored = await deps.sessions.load(code.toUpperCase());
  return stored ? toView(stored.state, deviceId) : null;
}

async function isHost(deps: Deps, code: string, hostKey?: string): Promise<boolean | null> {
  const stored = await deps.sessions.load(code);
  if (!stored) return null;
  return !!hostKey && (await hashHostKey(hostKey)) === stored.hostKeyHash;
}

async function dispatchAs(deps: Deps, code: string, action: PartyAction, actor: Actor): Promise<Result> {
  const ctx = { now: deps.now(), rng: deps.rng, newId: deps.newId };
  let before = new Set<string>();
  const result = await mutateSession(deps.sessions, code, (s) => {
    before = new Set((s.state.turn?.recent ?? []).map((r) => r.id));
    return applyAction(s.state, action, actor, ctx);
  });
  if (!result.ok) return result;
  if (action.type === 'react') {
    // Las reacciones solo le interesan a la TV: no hacemos que todos vuelvan a pedir la vista.
    const reactions = (result.state.turn?.recent ?? []).filter((r) => !before.has(r.id));
    await deps.notify(code, { name: 'reaction', payload: { reactions } });
  } else {
    await deps.notify(code);
  }
  return result;
}

export async function dispatch(deps: Deps, code: string, action: PartyAction, creds: Creds): Promise<Result> {
  code = code.toUpperCase();
  const host = await isHost(deps, code, creds.hostKey);
  if (host === null) return { ok: false, error: 'not_found' };

  let actor: Actor;
  if (host) actor = { kind: 'host' };
  else if (creds.deviceId) actor = { kind: 'device', deviceId: creds.deviceId };
  else return { ok: false, error: 'forbidden' };

  let failedVideo: string | undefined;
  if (action.type === 'videoFailed') {
    const stored = await deps.sessions.load(code);
    if (stored?.state.turn?.id === action.turnId) failedVideo = stored.state.turn.song?.videoId;
  }

  const result = await dispatchAs(deps, code, action, actor);
  if (result.ok && failedVideo) await deps.catalog.markInvalid([failedVideo]);
  return result;
}

export async function addSong(
  deps: Deps,
  code: string,
  creds: Creds,
  input: { participantId: string; link?: string; videoId?: string; dedication?: string; partnerId?: string },
): Promise<AddSongResult> {
  const videoId = input.videoId ?? (input.link ? parseYouTubeId(input.link) : null);
  if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return { ok: false, error: 'bad_link' };

  const check = await deps.checkVideo(videoId);
  if (!check.ok) {
    if (check.reason !== 'network') await deps.catalog.markInvalid([videoId]);
    return { ok: false, error: check.reason };
  }

  const song = { videoId, title: check.title, channel: check.channel, thumbnail: check.thumbnail };
  await deps.catalog.upsert(song);
  const result = await dispatch(
    deps,
    code,
    { type: 'addSong', participantId: input.participantId, song: { ...song, dedication: input.dedication, ...(input.partnerId ? { partnerId: input.partnerId } : {}) } },
    creds,
  );
  if (result.ok) await deps.catalog.recordPick(videoId);
  return result;
}

/** Revisa que la primera canción de cada candidato siga funcionando. */
export async function revalidateUpcoming(deps: Deps, code: string, hostKey: string): Promise<void> {
  code = code.toUpperCase();
  if (!(await isHost(deps, code, hostKey))) return;
  const stored = await deps.sessions.load(code);
  if (!stored) return;

  const { state } = stored;
  const upcoming = state.participants
    .filter((p) => !state.sungThisRound.includes(p.id))
    .map((p) => p.queue[firstValidSongIndex(p)])
    .filter((s) => !!s);

  const checks = await Promise.all(upcoming.map((s) => deps.checkVideo(s.videoId)));
  const bad = upcoming.filter((_, i) => {
    const c = checks[i];
    return !c.ok && c.reason !== 'network';
  });
  if (bad.length === 0) return;

  const ids = bad.map((s) => s.videoId);
  await deps.catalog.markInvalid(ids);
  await dispatchAs(deps, code, { type: 'markInvalid', videoIds: ids }, { kind: 'system' });
}

export async function searchCatalog(deps: Deps, q: string): Promise<CatalogEntry[]> {
  const n = normalize(q);
  if (n.length < 2) return [];
  return deps.catalog.search(n, 20);
}
