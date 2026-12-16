import {
  MAX_NAME,
  MAX_PARTICIPANTS,
  MAX_QUEUE,
  type Actor,
  type Ctx,
  type PartyAction,
  type PartyError,
  type PartyState,
  type Result,
} from './types';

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
  removeSong: 'owner',
  reorderQueue: 'owner',
  setAdmin: 'host',
  setCountdown: 'host',
  removeParticipant: 'admin',
  postpone: 'admin',
  pause: 'admin',
  resume: 'admin',
  start: 'host',
  beginCountdown: 'host',
  startSong: 'host',
  songEnded: 'host',
  next: 'host',
  videoFailed: 'host',
  skip: 'admin',
  markInvalid: 'system',
};

const fail = (error: PartyError): Result => ({ ok: false, error });

/** Reductor puro: aplica una acción si el actor tiene permiso. Nunca muta la entrada. */
export function applyAction(state: PartyState, action: PartyAction, actor: Actor, ctx: Ctx): Result {
  const participantId = 'participantId' in action ? action.participantId : undefined;
  if (!authorize(state, actor, LEVELS[action.type], participantId)) return fail('forbidden');

  const s = structuredClone(state);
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
      return { ok: true, state: s };
    }

    case 'addSong': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      if (p.queue.length >= MAX_QUEUE) return fail('queue_full');
      if (p.queue.some((q) => q.videoId === action.song.videoId)) return fail('duplicate');
      p.queue.push({ ...action.song, id: ctx.newId() });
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
      return { ok: true, state: s };
    }

    case 'postpone': {
      const p = find(action.participantId);
      if (!p) return fail('not_found');
      p.postponed = true;
      return { ok: true, state: s };
    }

    case 'markInvalid': {
      const bad = new Set(action.videoIds);
      for (const p of s.participants) for (const q of p.queue) if (bad.has(q.videoId)) q.invalid = true;
      return { ok: true, state: s };
    }

    default:
      return fail('invalid');
  }
}
