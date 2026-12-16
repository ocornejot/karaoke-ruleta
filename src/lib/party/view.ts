import { upgrade } from './reducer';
import type { Participant, PartyState, Turn } from './types';

export type PublicParticipant = Omit<Participant, 'deviceId'>;

/** El turno sin los votos individuales: solo promedio, cuántos votaron y mi voto. */
export interface PublicTurn extends Omit<Turn, 'ratings'> {
  ratingAvg: number | null;
  ratingCount: number;
  myRating: number | null;
}

export interface PartyView extends Omit<PartyState, 'participants' | 'turn'> {
  participants: PublicParticipant[];
  turn: PublicTurn | null;
  /** ids de participantes creados desde este celular */
  mine: string[];
  amAdmin: boolean;
}

function stripDevice(p: Participant): PublicParticipant {
  const copy: Partial<Participant> = { ...p };
  delete copy.deviceId;
  return copy as PublicParticipant;
}

/** Lo que ve un dispositivo: sin deviceIds ajenos ni propios. */
export function toView(raw: PartyState, deviceId: string | null): PartyView {
  const state = upgrade(raw);
  const mineList = deviceId ? state.participants.filter((p) => p.deviceId === deviceId) : [];
  return {
    ...state,
    participants: state.participants.map(stripDevice),
    turn: state.turn ? publicTurn(state.turn, deviceId) : null,
    mine: mineList.map((p) => p.id),
    amAdmin: mineList.some((p) => p.isAdmin),
  };
}

function publicTurn(t: Turn, deviceId: string | null): PublicTurn {
  const { ratings, ...rest } = t;
  const votes = Object.values(ratings);
  return {
    ...rest,
    ratingAvg: votes.length ? Math.round((votes.reduce((a, b) => a + b, 0) / votes.length) * 10) / 10 : null,
    ratingCount: votes.length,
    myRating: deviceId ? (ratings[deviceId] ?? null) : null,
  };
}
