export type Status = 'lobby' | 'spinning' | 'countdown' | 'singing' | 'celebrating' | 'waiting';

export interface Song {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  invalid?: boolean;
}

export interface Participant {
  id: string;
  name: string;
  deviceId: string;
  isAdmin: boolean;
  postponed: boolean;
  joinedAt: number;
  queue: Song[];
}

/** candidates = ids de participantes mostrados en la ruleta */
export interface Turn {
  id: string;
  participantId: string;
  song: Song;
  candidates: string[];
}

export interface PartyState {
  code: string;
  createdAt: number;
  countdownSeconds: number;
  status: Status;
  paused: boolean;
  round: number;
  sungThisRound: string[];
  participants: Participant[];
  turn: Turn | null;
  /** nombres de quienes no tienen canción */
  reminder: string[];
}

export type Actor = { kind: 'host' } | { kind: 'device'; deviceId: string } | { kind: 'system' };

export type PartyError = 'forbidden' | 'not_found' | 'invalid' | 'queue_full' | 'duplicate' | 'stale' | 'too_many';

export type Result = { ok: true; state: PartyState } | { ok: false; error: PartyError };

export interface Ctx {
  now: number;
  rng: () => number;
  newId: () => string;
}

export type PartyAction =
  | { type: 'join'; name: string }
  | { type: 'addSong'; participantId: string; song: Omit<Song, 'id' | 'invalid'> }
  | { type: 'removeSong'; participantId: string; songId: string }
  | { type: 'reorderQueue'; participantId: string; songIds: string[] }
  | { type: 'setAdmin'; participantId: string; isAdmin: boolean }
  | { type: 'setCountdown'; seconds: number }
  | { type: 'removeParticipant'; participantId: string }
  | { type: 'postpone'; participantId: string }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'start' }
  | { type: 'beginCountdown'; turnId: string }
  | { type: 'startSong'; turnId: string }
  | { type: 'songEnded'; turnId: string }
  | { type: 'next'; turnId: string }
  | { type: 'videoFailed'; turnId: string }
  | { type: 'skip'; turnId: string }
  | { type: 'markInvalid'; videoIds: string[] };

export const MAX_QUEUE = 10;
export const MAX_PARTICIPANTS = 50;
export const MAX_NAME = 30;
