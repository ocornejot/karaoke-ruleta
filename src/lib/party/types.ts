export type Status = 'lobby' | 'spinning' | 'choosing' | 'countdown' | 'singing' | 'celebrating' | 'waiting' | 'ended';

export interface Song {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  invalid?: boolean;
  /** "Para mi mamá ❤️" */
  dedication?: string;
  /** dueto: a quién invitó (no tiene que aceptar; ya están en el mismo lugar) */
  partnerId?: string;
  /** nombre del invitado (copia, por si lo quitan de la fiesta) */
  partnerName?: string;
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

export const REACTION_EMOJIS = ['👏', '🔥', '❤️', '😂', '🌹', '🎉'] as const;

export interface Reaction {
  id: string;
  emoji: string;
}

/** Alguien que le echó porras a una canción, y cuántas reacciones mandó. */
export interface Fan {
  participantId: string;
  name: string;
  count: number;
}

/** candidates = ids de participantes mostrados en la ruleta */
export interface Turn {
  id: string;
  participantId: string;
  /** se guarda por si quitan al participante antes de registrar su presentación */
  singerName: string;
  /** null: la ruleta (modo parejo) escogió a alguien sin canción; está eligiendo */
  song: Song | null;
  candidates: string[];
  reactions: number;
  /** últimas reacciones (para que la TV las haga flotar) */
  recent: Reaction[];
  /** quiénes reaccionaron y cuánto, de más a menos (sin quien canta) */
  fans?: Fan[];
  /** deviceId → estrellas 1..5 (nunca sale en la vista) */
  ratings: Record<string, number>;
  /** solo esta persona podía salir (última de la ronda o única con canción): la TV no gira, solo la anuncia */
  lastOfRound?: boolean;
  /** el admin le cambió la canción (se equivocó): está eligiendo otra, sin perder el turno */
  changing?: boolean;
  /** "Reiniciar desde el inicio": no recortar la intro */
  fromStart?: boolean;
  /** cuántas veces se reinició (la TV vuelve a montar el video) */
  restarts?: number;
}

export interface Performance {
  turnId: string;
  participantId: string;
  name: string;
  title: string;
  /** para avisar "ya se cantó hoy" (opcional: estados viejos no lo traen) */
  videoId?: string;
  dedication?: string;
  /** dueto: con quién la cantó */
  partnerId?: string;
  partnerName?: string;
  reactions: number;
  /** quiénes le echaron porras (opcional: estados viejos no lo traen) */
  fans?: Fan[];
  ratingSum: number;
  ratingCount: number;
  skipped: boolean;
}

export type RouletteMode = 'withSong' | 'everyone';

export interface SongAdded {
  id: string;
  /** quién la apartó (el cel no se avisa a sí mismo) */
  participantId?: string;
  name: string;
  title: string;
  /** para la miniatura (opcional: estados viejos no lo traen) */
  videoId?: string;
  at: number;
}

export const MAX_RECENT_ADDS = 5;

export interface Settings {
  ratingsEnabled: boolean;
  announcerVoice: boolean;
  /** withSong: solo quienes tienen canción · everyone: todos, parejo */
  rouletteMode: RouletteMode;
  waitingMusic: boolean;
  /** volumen de la música de fondo: 0 normal, 1 bajita, 2 muy bajita */
  musicLevel: MusicLevel;
}

export type MusicLevel = 0 | 1 | 2;

export type SettingKey = 'ratingsEnabled' | 'announcerVoice' | 'waitingMusic';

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
  settings: Settings;
  history: Performance[];
  lastFailure: { participantId: string; title: string; at: number } | null;
  /** últimas canciones agregadas (aviso discreto en la tele) */
  recentAdds: SongAdded[];
}

export type Actor = { kind: 'host' } | { kind: 'device'; deviceId: string } | { kind: 'system' };

export type PartyError = 'forbidden' | 'not_found' | 'invalid' | 'queue_full' | 'duplicate' | 'stale' | 'too_many' | 'ended';

export type Result = { ok: true; state: PartyState } | { ok: false; error: PartyError };

export interface Ctx {
  now: number;
  rng: () => number;
  newId: () => string;
}

export type PartyAction =
  | { type: 'join'; name: string }
  | { type: 'addSong'; participantId: string; song: Omit<Song, 'id' | 'invalid' | 'partnerName'> }
  | { type: 'setSetting'; key: SettingKey; value: boolean }
  | { type: 'removeSong'; participantId: string; songId: string }
  | { type: 'reorderQueue'; participantId: string; songIds: string[] }
  | { type: 'setAdmin'; participantId: string; isAdmin: boolean }
  | { type: 'setCountdown'; seconds: number }
  | { type: 'removeParticipant'; participantId: string }
  | { type: 'postpone'; participantId: string }
  | { type: 'pause' }
  /** cierra la fiesta: ya no se aceptan cambios; queda el resumen de la noche */
  | { type: 'endParty' }
  /** seguir sin esperar a quienes no han apartado canción en esta ronda */
  | { type: 'nextRound' }
  | { type: 'resume' }
  | { type: 'start' }
  | { type: 'beginCountdown'; turnId: string }
  | { type: 'startSong'; turnId: string }
  | { type: 'songEnded'; turnId: string }
  | { type: 'next'; turnId: string }
  | { type: 'videoFailed'; turnId: string }
  | { type: 'skip'; turnId: string }
  | { type: 'markInvalid'; videoIds: string[] }
  | { type: 'dismissFailure' }
  /** participantId: a quién de ese cel se le acreditan (si tiene varios) */
  | { type: 'react'; turnId: string; emojis: string[]; participantId?: string }
  | { type: 'rate'; turnId: string; stars: number }
  | { type: 'restartSong'; turnId: string }
  /** se equivocó de canción: se tira la actual y elige otra sin perder el turno */
  | { type: 'changeSong'; turnId: string }
  /** quien está eligiendo canta una de sus canciones apartadas */
  | { type: 'chooseSong'; participantId: string; songId: string }
  | { type: 'setRouletteMode'; mode: RouletteMode }
  | { type: 'setMusicLevel'; level: number }
  | { type: 'unpostpone'; participantId: string };

export const MAX_QUEUE = 10;
export const MAX_PARTICIPANTS = 50;
export const MAX_NAME = 30;
export const MAX_DEDICATION = 60;
export const MAX_RECENT = 30;
export const MAX_REACTIONS_PER_ACTION = 20;
