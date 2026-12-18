import { pickNext } from './roulette';
import {
  MAX_DEDICATION,
  MAX_NAME,
  MAX_PARTICIPANTS,
  MAX_QUEUE,
  MAX_REACTIONS_PER_ACTION,
  MAX_RECENT,
  MAX_RECENT_ADDS,
  REACTION_EMOJIS,
  type Actor,
  type Ctx,
  type PartyAction,
  type PartyError,
  type PartyState,
  type Result,
  type Settings,
  type Song,
  type Status,
  type Turn,
} from './types';

const ACTIVE_TURN: Status[] = ['spinning', 'choosing', 'countdown', 'singing'];

/** Elige el siguiente turno (o espera) sobre el borrador `s`. */
function advance(s: PartyState, ctx: Ctx): void {
  const pick = pickNext(s, ctx.rng);
  s.reminder = pick.reminder;
  if (pick.kind === 'wait') {
    s.status = 'waiting';
    s.turn = null;
    return;
  }
  if (pick.newRound) {
    s.round += 1;
    s.sungThisRound = [];
  }
  const p = s.participants.find((x) => x.id === pick.participantId)!;
  const song = pick.songIndex >= 0 ? p.queue.splice(pick.songIndex, 1)[0] : null;
  s.turn = newTurn(ctx, p.id, p.name, song, pick.candidates);
  if (pick.lastOfRound) s.turn.lastOfRound = true;
  s.status = 'spinning';
}

function newTurn(ctx: Ctx, participantId: string, singerName: string, song: Song | null, candidates: string[]): Turn {
  return { id: ctx.newId(), participantId, singerName, song, candidates, reactions: 0, recent: [], ratings: {} };
}

/** Guarda la presentación del turno actual en el historial de la noche. */
function record(s: PartyState, skipped: boolean): void {
  const t = s.turn!;
  const votes = Object.values(t.ratings);
  s.history.push({
    turnId: t.id,
    participantId: t.participantId,
    name: t.singerName,
    title: t.song?.title ?? '',
    ...(t.song ? { videoId: t.song.videoId } : {}),
    ...(t.song?.dedication ? { dedication: t.song.dedication } : {}),
    ...(t.song?.partnerId ? { partnerId: t.song.partnerId, partnerName: t.song.partnerName } : {}),
    reactions: t.reactions,
    ...(t.fans?.length ? { fans: t.fans } : {}),
    ratingSum: votes.reduce((a, b) => a + b, 0),
    ratingCount: votes.length,
    skipped,
  });
}

/** Quien cantó ya no entra en esta ronda; en un dueto, tampoco el invitado. */
function markSung(s: PartyState): void {
  const t = s.turn!;
  const ids = [t.participantId, t.song?.partnerId].filter((id): id is string => !!id && s.participants.some((p) => p.id === id));
  for (const id of ids) if (!s.sungThisRound.includes(id)) s.sungThisRound.push(id);
}

const EMOJIS = new Set<string>(REACTION_EMOJIS);

const DEFAULT_SETTINGS: Settings = { ratingsEnabled: false, announcerVoice: true, rouletteMode: 'withSong', waitingMusic: true, musicLevel: 0 };
const BOOLEAN_SETTINGS = new Set(['ratingsEnabled', 'announcerVoice', 'waitingMusic']);

/** Llena los campos que no existían en fiestas guardadas antes de la tanda 2. */
export function upgrade(s: PartyState): PartyState {
  const turn = s.turn
    ? {
        ...s.turn,
        singerName: s.turn.singerName ?? s.participants.find((p) => p.id === s.turn!.participantId)?.name ?? '',
        reactions: s.turn.reactions ?? 0,
        recent: s.turn.recent ?? [],
        ratings: s.turn.ratings ?? {},
      }
    : null;
  return {
    ...s,
    turn,
    settings: { ...DEFAULT_SETTINGS, ...s.settings },
    history: s.history ?? [],
    lastFailure: s.lastFailure ?? null,
    recentAdds: s.recentAdds ?? [],
  };
}

export function initialState(code: string, now: number): PartyState {
  return {
    code,
    createdAt: now,
    countdownSeconds: 10,
    status: 'lobby',
    paused: false,
    round: 1,
    sungThisRound: [],
    participants: [],
    turn: null,
    reminder: [],
    settings: { ...DEFAULT_SETTINGS },
    history: [],
    lastFailure: null,
    recentAdds: [],
  };
}

type Level = 'any' | 'owner' | 'admin' | 'host' | 'system';

function isAdmin(state: PartyState, actor: Actor): boolean {
  if (actor.kind === 'host') return true;
  if (actor.kind !== 'device') return false;
  return state.participants.some((p) => p.deviceId === actor.deviceId && p.isAdmin);
}

function authorize(state: PartyState, actor: Actor, level: Level, participantId?: string): boolean {
  if (level === 'system') return actor.kind === 'system';
  if (actor.kind === 'system') return false;
  switch (level) {
    case 'any':
      return true;
    case 'host':
      return actor.kind === 'host';
    case 'admin':
      return isAdmin(state, actor);
    case 'owner': {
      if (isAdmin(state, actor)) return true;
      const p = state.participants.find((x) => x.id === participantId);
      return actor.kind === 'device' && !!p && p.deviceId === actor.deviceId;
    }
  }
}

const LEVELS: Record<PartyAction['type'], Level> = {
  join: 'any',
  addSong: 'owner',
  setSetting: 'admin',
  removeSong: 'owner',
  reorderQueue: 'owner',
  setAdmin: 'host',
  setCountdown: 'admin',
  removeParticipant: 'admin',
  postpone: 'admin',
  pause: 'admin',
  resume: 'admin',
  start: 'host',
  beginCountdown: 'host',
  startSong: 'host',
  songEnded: 'admin',
  next: 'host',
  videoFailed: 'host',
  skip: 'admin',
  markInvalid: 'system',
  dismissFailure: 'any',
  react: 'any',
  rate: 'any',
  restartSong: 'admin',
  changeSong: 'admin',
  chooseSong: 'owner',
  setRouletteMode: 'admin',
  setMusicLevel: 'admin',
  unpostpone: 'admin',
  endParty: 'admin',
  nextRound: 'admin',
};

const fail = (error: PartyError): Result => ({ ok: false, error });

function sameTurn(s: PartyState, turnId: string, statuses: Status[]): boolean {
  return !!s.turn && s.turn.id === turnId && statuses.includes(s.status);
}

/** Reductor puro: aplica una acción si el actor tiene permiso. Nunca muta la entrada. */
export function applyAction(state: PartyState, action: PartyAction, actor: Actor, ctx: Ctx): Result {
  if (state.status === 'ended') return fail('ended');
  const participantId = 'participantId' in action ? action.participantId : undefined;
  if (!authorize(state, actor, LEVELS[action.type], participantId)) return fail('forbidden');

  const s = upgrade(structuredClone(state));
  const find = (id: string) => s.participants.find((p) => p.id === id);

  switch (action.type) {
    case 'join': {
      const name = action.name.trim();
      if (name.length < 1 || name.length > MAX_NAME) return fail('invalid');
      if (s.participants.length >= MAX_PARTICIPANTS) return fail('too_many');
      if (actor.kind !== 'device') return fail('invalid');
      s.participants.push({
        id: ctx.newId(),
        name,
        deviceId: actor.deviceId,
        isAdmin: false,
        postponed: false,
        joinedAt: ctx.now,
        queue: [],
      });
      // Entra a la ronda actual: si la fiesta estaba esperando (p. ej. en modo parejo), arranca ya.
      if (s.status === 'waiting' && !s.paused) advance(s, ctx);
      return { ok: true, state: s };
    }

    case 'addSong': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      if (p.queue.length >= MAX_QUEUE) return fail('queue_full');
      if (p.queue.some((q) => q.videoId === action.song.videoId)) return fail('duplicate');
      const dedication = action.song.dedication?.trim() || undefined;
      if (dedication && dedication.length > MAX_DEDICATION) return fail('invalid');
      const { partnerId: invited, ...meta } = action.song;
      let duet: Pick<Song, 'partnerId' | 'partnerName'> = {};
      if (invited) {
        const partner = find(invited);
        if (!partner || partner.id === p.id) return fail('invalid');
        duet = { partnerId: partner.id, partnerName: partner.name };
      }
      p.queue.push({ ...meta, ...duet, dedication, id: ctx.newId() });
      s.recentAdds = [...s.recentAdds, { id: ctx.newId(), participantId: p.id, name: p.name, title: action.song.title, videoId: action.song.videoId, at: ctx.now }].slice(-MAX_RECENT_ADDS);
      if (s.lastFailure?.participantId === p.id) s.lastFailure = null;
      // Modo parejo: la ruleta escogió a esta persona y estaba eligiendo canción.
      // También cuando el admin le cambió la canción: canta la que acaba de apartar.
      if (s.status === 'choosing' && s.turn?.participantId === p.id && !s.turn.song) {
        s.turn.song = p.queue.pop()!;
        delete s.turn.changing;
        s.status = 'countdown';
      }
      if (s.status === 'waiting' && !s.paused) advance(s, ctx);
      return { ok: true, state: s };
    }

    case 'removeSong': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      const before = p.queue.length;
      p.queue = p.queue.filter((q) => q.id !== action.songId);
      if (p.queue.length === before) return fail('not_found');
      return { ok: true, state: s };
    }

    case 'reorderQueue': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      const ids = action.songIds;
      const current = p.queue.map((q) => q.id);
      const same = ids.length === current.length && new Set(ids).size === ids.length && ids.every((id) => current.includes(id));
      if (!same) return fail('invalid');
      p.queue = ids.map((id) => p.queue.find((q) => q.id === id)!);
      return { ok: true, state: s };
    }

    case 'setAdmin': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      p.isAdmin = action.isAdmin;
      return { ok: true, state: s };
    }

    case 'setSetting': {
      if (!BOOLEAN_SETTINGS.has(action.key) || typeof action.value !== 'boolean') return fail('invalid');
      s.settings[action.key] = action.value;
      return { ok: true, state: s };
    }

    case 'setRouletteMode':
      if (action.mode !== 'withSong' && action.mode !== 'everyone') return fail('invalid');
      s.settings.rouletteMode = action.mode;
      return { ok: true, state: s };

    case 'setMusicLevel':
      if (action.level !== 0 && action.level !== 1 && action.level !== 2) return fail('invalid');
      s.settings.musicLevel = action.level;
      return { ok: true, state: s };

    case 'unpostpone': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      p.postponed = false;
      if (s.status === 'waiting' && !s.paused) advance(s, ctx);
      return { ok: true, state: s };
    }

    case 'setCountdown': {
      const n = action.seconds;
      if (!Number.isInteger(n) || n < 3 || n > 60) return fail('invalid');
      s.countdownSeconds = n;
      return { ok: true, state: s };
    }

    case 'removeParticipant': {
      if (!find(action.participantId)) return fail('not_found');
      s.participants = s.participants.filter((p) => p.id !== action.participantId);
      s.sungThisRound = s.sungThisRound.filter((id) => id !== action.participantId);
      // Sus duetos pendientes se vuelven solos de quien lo invitó.
      const solo = (q: Song) => {
        if (q.partnerId !== action.participantId) return;
        delete q.partnerId;
        delete q.partnerName;
      };
      for (const x of s.participants) x.queue.forEach(solo);
      if (s.turn?.song) solo(s.turn.song);
      if (s.turn?.participantId === action.participantId && ACTIVE_TURN.includes(s.status)) advance(s, ctx);
      return { ok: true, state: s };
    }

    case 'postpone': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      p.postponed = true;
      // Si la fiesta lo estaba esperando a él, ya puede seguir.
      if (s.status === 'waiting' && !s.paused) advance(s, ctx);
      return { ok: true, state: s };
    }

    case 'react': {
      if (actor.kind !== 'device') return fail('invalid');
      if (!sameTurn(s, action.turnId, ['singing'])) return fail('stale');
      const emojis = (Array.isArray(action.emojis) ? action.emojis : []).filter((e) => EMOJIS.has(e)).slice(0, MAX_REACTIONS_PER_ACTION);
      if (emojis.length === 0) return fail('invalid');
      const t = s.turn!;
      t.reactions += emojis.length;
      t.recent = [...t.recent, ...emojis.map((emoji) => ({ id: ctx.newId(), emoji }))].slice(-MAX_RECENT);
      // ¿Quién de ese cel fue? El que dice, si es suyo; si no, el primero del cel.
      const own = s.participants.filter((p) => p.deviceId === actor.deviceId);
      const fan = own.find((p) => p.id === action.participantId) ?? own[0];
      if (fan && fan.id !== t.participantId && fan.id !== t.song?.partnerId) {
        const fans = (t.fans ?? []).map((f) => ({ ...f }));
        const prev = fans.find((f) => f.participantId === fan.id);
        if (prev) {
          prev.count += emojis.length;
          prev.name = fan.name;
        } else fans.push({ participantId: fan.id, name: fan.name, count: emojis.length });
        t.fans = fans.sort((a, b) => b.count - a.count);
      }
      return { ok: true, state: s };
    }

    case 'rate': {
      if (actor.kind !== 'device') return fail('invalid');
      if (!sameTurn(s, action.turnId, ['singing', 'celebrating'])) return fail('stale');
      if (!s.settings.ratingsEnabled) return fail('invalid');
      const singers = [s.turn!.participantId, s.turn!.song?.partnerId].map((id) => id && find(id));
      if (singers.some((x) => x && x.deviceId === actor.deviceId)) return fail('forbidden');
      if (!Number.isInteger(action.stars) || action.stars < 1 || action.stars > 5) return fail('invalid');
      s.turn!.ratings[actor.deviceId] = action.stars;
      return { ok: true, state: s };
    }

    case 'dismissFailure': {
      if (!s.lastFailure) return { ok: true, state: s };
      const owner = find(s.lastFailure.participantId);
      const ownsIt = actor.kind === 'device' && owner?.deviceId === actor.deviceId;
      if (!ownsIt && !isAdmin(s, actor)) return fail('forbidden');
      s.lastFailure = null;
      return { ok: true, state: s };
    }

    case 'markInvalid': {
      const bad = new Set(action.videoIds);
      for (const p of s.participants) for (const q of p.queue) if (bad.has(q.videoId)) q.invalid = true;
      return { ok: true, state: s };
    }

    case 'nextRound':
      if (s.status !== 'waiting') return fail('invalid');
      s.round += 1;
      s.sungThisRound = [];
      if (!s.paused) advance(s, ctx);
      return { ok: true, state: s };

    case 'endParty':
      // Lo que se alcanzó a cantar cuenta para el resumen de la noche.
      if (s.turn && (s.status === 'singing' || s.status === 'celebrating')) record(s, false);
      s.turn = null;
      s.paused = false;
      s.status = 'ended';
      return { ok: true, state: s };

    case 'pause':
      s.paused = true;
      return { ok: true, state: s };

    case 'resume':
      s.paused = false;
      if (s.status === 'waiting') advance(s, ctx);
      return { ok: true, state: s };

    case 'start':
      if (s.status !== 'lobby') return fail('stale');
      advance(s, ctx);
      return { ok: true, state: s };

    case 'beginCountdown':
      if (!sameTurn(s, action.turnId, ['spinning'])) return fail('stale');
      s.status = s.turn!.song ? 'countdown' : 'choosing';
      return { ok: true, state: s };

    case 'startSong':
      if (!sameTurn(s, action.turnId, ['countdown'])) return fail('stale');
      s.status = 'singing';
      return { ok: true, state: s };

    case 'restartSong':
      if (!sameTurn(s, action.turnId, ['singing'])) return fail('stale');
      s.turn!.fromStart = true;
      s.turn!.restarts = (s.turn!.restarts ?? 0) + 1;
      return { ok: true, state: s };

    case 'changeSong': {
      if (!sameTurn(s, action.turnId, ['countdown', 'singing'])) return fail('stale');
      const t = s.turn!;
      // La equivocada se tira; empieza de cero con la nueva.
      t.song = null;
      t.changing = true;
      t.reactions = 0;
      t.recent = [];
      delete t.fans;
      t.ratings = {};
      delete t.fromStart;
      delete t.restarts;
      s.status = 'choosing';
      return { ok: true, state: s };
    }

    case 'chooseSong': {
      if (s.status !== 'choosing' || s.turn?.participantId !== action.participantId || s.turn.song) return fail('stale');
      const p = find(action.participantId);
      const idx = p ? p.queue.findIndex((q) => q.id === action.songId && !q.invalid) : -1;
      if (!p || idx < 0) return fail('not_found');
      s.turn.song = p.queue.splice(idx, 1)[0];
      delete s.turn.changing;
      s.status = 'countdown';
      return { ok: true, state: s };
    }

    case 'songEnded':
      if (!sameTurn(s, action.turnId, ['singing'])) return fail('stale');
      markSung(s);
      s.status = 'celebrating';
      return { ok: true, state: s };

    case 'next':
      if (!sameTurn(s, action.turnId, ['celebrating'])) return fail('stale');
      record(s, false);
      advance(s, ctx);
      return { ok: true, state: s };

    case 'skip':
      if (!sameTurn(s, action.turnId, ACTIVE_TURN)) return fail('stale');
      if (s.status === 'singing') {
        // Ya estaban cantando: cuenta como turno de los dos.
        markSung(s);
        record(s, true);
      } else if (!s.sungThisRound.includes(s.turn!.participantId)) s.sungThisRound.push(s.turn!.participantId);
      advance(s, ctx);
      return { ok: true, state: s };

    case 'videoFailed': {
      if (!sameTurn(s, action.turnId, ['countdown', 'singing'])) return fail('stale');
      const turn = s.turn!;
      const p = find(turn.participantId);
      const failed = turn.song!;
      for (const x of s.participants) for (const q of x.queue) if (q.videoId === failed.videoId) q.invalid = true;
      // La canción regresa al inicio de su lista, en rojo, para que la persona sepa cuál falló.
      if (p && p.queue.length < MAX_QUEUE) p.queue.unshift({ ...failed, invalid: true });
      s.lastFailure = { participantId: turn.participantId, title: failed.title, at: ctx.now };
      const idx = p ? p.queue.findIndex((q) => !q.invalid) : -1;
      if (p && idx >= 0) {
        const [song] = p.queue.splice(idx, 1);
        s.turn = newTurn(ctx, p.id, p.name, song, [p.id]);
        s.status = 'singing';
      } else {
        advance(s, ctx);
      }
      return { ok: true, state: s };
    }
  }
}
