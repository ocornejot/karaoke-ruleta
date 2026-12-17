// Utilidades solo para pruebas.
import type { Ctx, Participant, PartyState, Song, Turn } from './types';

export function song(videoId: string, extra: Partial<Song> = {}): Song {
  return { id: `s-${videoId}`, videoId, title: `Canción ${videoId}`, channel: 'Canal', thumbnail: '', ...extra };
}

export function person(name: string, songs: Song[] = [], extra: Partial<Participant> = {}): Participant {
  return { id: name, name, deviceId: `dev-${name}`, isAdmin: false, postponed: false, joinedAt: 0, queue: songs, ...extra };
}

export function party(extra: Partial<PartyState> = {}): PartyState {
  return {
    code: 'ABCD',
    createdAt: 0,
    countdownSeconds: 10,
    status: 'lobby',
    paused: false,
    round: 1,
    sungThisRound: [],
    participants: [],
    turn: null,
    reminder: [],
    settings: { ratingsEnabled: false, announcerVoice: true, rouletteMode: 'withSong', waitingMusic: true, musicLevel: 0 },
    history: [],
    lastFailure: null,
    recentAdds: [],
    ...extra,
  };
}

export function ctx(rngValue = 0): Ctx {
  let n = 0;
  return { now: 1000, rng: () => rngValue, newId: () => `id${++n}` };
}

export function turn(participantId: string, s: Song, extra: Partial<Turn> = {}): Turn {
  return { id: 't', participantId, singerName: participantId, song: s, candidates: [participantId], reactions: 0, recent: [], ratings: {}, ...extra };
}
