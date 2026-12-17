import { describe, expect, it } from 'vitest';
import { party, person, song } from './testkit';
import { upNext } from './upNext';

const six = () => ['A', 'B', 'C', 'D', 'E', 'F'].map((n) => person(n, [song(n.toLowerCase())]));

describe('upNext', () => {
  it('same seed → same order; another seed → another order', () => {
    const s = party({ participants: six() });
    const a = upNext(s, '1|0').map((x) => x.name);
    expect(upNext(s, '1|0').map((x) => x.name)).toEqual(a);
    expect(a.slice().sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    const others = ['1|1', '1|2', '2|0', '3|4'].map((seed) => upNext(s, seed).map((x) => x.name).join());
    expect(others.some((o) => o !== a.join())).toBe(true);
  });

  it('lists name and the title of the first valid song; excludes who has no valid song', () => {
    const s = party({
      participants: [person('A', [song('x', { invalid: true }), song('a2')]), person('C'), person('D', [song('d', { invalid: true })])],
    });
    expect(upNext(s, 'z')).toEqual([{ participantId: 'A', name: 'A', title: 'Canción a2' }]);
  });

  it('no adelanta a la ruleta: también salen quienes ya cantaron esta ronda (si tienen otra canción)', () => {
    const s = party({ sungThisRound: ['A', 'B'], participants: [person('A', [song('a')]), person('B', [song('b')]), person('Noé', [song('n')])] });
    expect(upNext(s, 'z').map((x) => x.name).sort()).toEqual(['A', 'B', 'Noé']);
  });

  it('when everyone with a song already sang, shows them all (new round)', () => {
    const s = party({ sungThisRound: ['A', 'B'], participants: [person('A', [song('a')]), person('B', [song('b')])] });
    expect(upNext(s, 'z').map((x) => x.name).sort()).toEqual(['A', 'B']);
  });
});

describe('upNext exclude', () => {
  it('leaves out the current singer', () => {
    const s = party({ participants: [person('A', [song('a')]), person('B', [song('b')])] });
    expect(upNext(s, 'z', 'A').map((x) => x.name)).toEqual(['B']);
  });

  it('a duet shows both names', () => {
    const items = upNext({ participants: [{ id: 'A', name: 'Ana', queue: [{ id: 's', videoId: 'v', title: 'T', channel: '', thumbnail: '', partnerId: 'B', partnerName: 'Beto' }] }], sungThisRound: [] }, 'x');
    expect(items[0].name).toBe('Ana y Beto');
  });
});
