import { upgrade } from './reducer';
import type { Participant, PartyState } from './types';

export type PublicParticipant = Omit<Participant, 'deviceId'>;

export interface PartyView extends Omit<PartyState, 'participants'> {
  participants: PublicParticipant[];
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
    mine: mineList.map((p) => p.id),
    amAdmin: mineList.some((p) => p.isAdmin),
  };
}
