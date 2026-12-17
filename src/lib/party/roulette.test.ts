import { describe, expect, it } from 'vitest';
import { pickNext } from './roulette';
import { party, person, song } from './testkit';

const three = () => [person('A', [song('a')]), person('B', [song('b')]), person('C', [song('c')])];

describe('pickNext', () => {
  it('elige entre todos los que tienen canción', () => {
    const s = party({ participants: three() });
    expect(pickNext(s, () => 0)).toMatchObject({ kind: 'pick', participantId: 'A', candidates: ['A', 'B', 'C'], newRound: false });
    expect(pickNext(s, () => 0.99)).toMatchObject({ kind: 'pick', participantId: 'C' });
  });

  it('excluye a quien ya cantó en la ronda', () => {
    const s = party({ participants: three(), sungThisRound: ['A'] });
    // la rueda muestra solo a quienes faltan en la ronda
    expect(pickNext(s, () => 0)).toMatchObject({ candidates: ['B', 'C'], participantId: 'B' });
  });

  it('NO empieza ronda nueva mientras falte alguien sin canción: espera y le recuerda que aparte', () => {
    const s = party({
      participants: [person('A', [song('a')]), person('B', [song('b')]), person('C')],
      sungThisRound: ['A', 'B'],
    });
    expect(pickNext(s, () => 0)).toEqual({ kind: 'wait', reminder: ['C'] });
  });

  it('los pospuestos no detienen la ronda', () => {
    const s = party({
      participants: [person('A', [song('a')]), person('B', [song('b')]), person('C', [], { postponed: true })],
      sungThisRound: ['A', 'B'],
    });
    expect(pickNext(s, () => 0)).toEqual({
      kind: 'pick',
      participantId: 'A',
      songIndex: 0,
      candidates: ['A', 'B'],
      newRound: true,
      lastOfRound: false,
      reminder: ['C'],
    });
  });

  it('marca al último de la ronda: ya todos saben que le toca, no hace falta girar', () => {
    const s = party({ participants: three(), sungThisRound: ['A', 'B'] });
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'C', lastOfRound: true });
    expect(pickNext(party({ participants: three(), sungThisRound: ['A'] }), () => 0)).toMatchObject({ lastOfRound: false });
  });

  it('si solo una persona puede salir (los demás no tienen canción), tampoco se gira', () => {
    const s = party({ participants: [person('A'), person('B'), person('C', [song('c')])], sungThisRound: ['A', 'B'] });
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'C', lastOfRound: true });
    const solo = party({ participants: [person('A', [song('a')])], sungThisRound: [] });
    expect(pickNext(solo, () => 0)).toMatchObject({ lastOfRound: true });
  });

  it('si Noé es el único con canción pero aún faltan otros por cantar, SÍ se gira (no se adelanta quién sigue)', () => {
    const s = party({ participants: [person('Ana'), person('Beto', [song('b')]), person('Noé', [song('n')])], sungThisRound: ['Beto'] });
    const pick = pickNext(s, () => 0);
    expect(pick).toMatchObject({ participantId: 'Noé', lastOfRound: false });
    if (pick.kind === 'pick') expect(pick.candidates.length).toBeGreaterThan(1);
  });

  it('al primer turno, si solo una persona tiene canción pero hay más en la fiesta, se gira', () => {
    const s = party({ participants: [person('A', [song('a')]), person('B'), person('C')] });
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'A', lastOfRound: false });
  });

  it('la rueda muestra solo a quienes faltan (con o sin canción); por defecto gana alguien con canción', () => {
    const s = party({
      participants: [person('Ana'), person('Beto', [song('b')]), person('Noé', [song('n')]), person('Carla')],
      sungThisRound: ['Beto'],
    });
    for (const r of [0, 0.5, 0.99]) {
      const pick = pickNext(s, () => r);
      expect(pick).toMatchObject({ kind: 'pick', participantId: 'Noé' });
      if (pick.kind === 'pick') expect(pick.candidates).toEqual(['Ana', 'Noé', 'Carla']);
    }
  });

  it('espera si nadie tiene canción', () => {
    const s = party({ participants: [person('A'), person('B'), person('C')] });
    expect(pickNext(s, () => 0)).toEqual({ kind: 'wait', reminder: ['A', 'B', 'C'] });
  });

  it('ignora canciones inválidas', () => {
    const s = party({ participants: [person('A', [song('a')]), person('B', [song('b', { invalid: true })])] });
    // un solo nombre con canción: la rueda muestra a toda la fiesta
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'A', candidates: ['A', 'B'], reminder: ['B'] });
  });

  it('usa la primera canción válida', () => {
    const s = party({ participants: [person('A', [song('x', { invalid: true }), song('a')])] });
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'A', songIndex: 1 });
  });

  it('prefiere a los no pospuestos', () => {
    const ps = three();
    ps[1].postponed = true;
    expect(pickNext(party({ participants: ps }), () => 0.5)).toMatchObject({ candidates: ['A', 'C'] });
  });

  it('un pospuesto queda fuera aunque sea el único que falta: empieza otra ronda', () => {
    const ps = three();
    ps[1].postponed = true;
    const s = party({ participants: ps, sungThisRound: ['A', 'C'] });
    expect(pickNext(s, () => 0)).toMatchObject({ candidates: ['A', 'C'], participantId: 'A', newRound: true });
  });

  it('si todos los que tienen canción están pospuestos, espera', () => {
    const ps = [person('A', [song('a')], { postponed: true }), person('B')];
    expect(pickNext(party({ participants: ps }), () => 0)).toMatchObject({ kind: 'wait' });
  });

  it('incluye a quien se unió a media ronda', () => {
    const s = party({ participants: [...three(), person('D', [song('d')])], sungThisRound: ['A', 'B', 'C'] });
    expect(pickNext(s, () => 0)).toMatchObject({ participantId: 'D', candidates: ['D'], newRound: false, lastOfRound: true });
  });

  describe('modo parejo (everyone)', () => {
    const everyone = { settings: { ratingsEnabled: false, announcerVoice: true, rouletteMode: 'everyone' as const, waitingMusic: true, musicLevel: 0 as const } };

    it('entran todos, tengan canción o no; si sale alguien sin canción, songIndex = -1', () => {
      const s = party({ ...everyone, participants: [person('A', [song('a')]), person('B'), person('C', [], { postponed: true })] });
      expect(pickNext(s, () => 0.99)).toMatchObject({ kind: 'pick', participantId: 'B', songIndex: -1, candidates: ['A', 'B'] });
    });

    it('nadie repite hasta completar la ronda', () => {
      const s = party({ ...everyone, participants: [person('A', [song('a')]), person('B')], sungThisRound: ['B'] });
      expect(pickNext(s, () => 0.99)).toMatchObject({ participantId: 'A', newRound: false });
      const done = party({ ...everyone, participants: [person('A', [song('a')]), person('B')], sungThisRound: ['A', 'B'] });
      expect(pickNext(done, () => 0.99)).toMatchObject({ participantId: 'B', newRound: true });
    });

    it('sin participantes activos espera', () => {
      expect(pickNext(party({ ...everyone, participants: [] }), () => 0)).toMatchObject({ kind: 'wait' });
    });
  });
});
