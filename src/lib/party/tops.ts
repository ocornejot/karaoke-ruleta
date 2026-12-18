import type { Performance } from './types';

export interface Tops {
  /** cuántas ha cantado cada quien: lista simple, en orden de su primera canción (no es competencia) */
  sungCount: { name: string; count: number }[];
  /** las 3 presentaciones con más reacciones */
  topSongs: Performance[];
  /** las 3 personas con más reacciones sumando todas sus canciones */
  topPeople: { name: string; reactions: number }[];
  bestRated: (Performance & { avg: number }) | null;
  /** las 3 personas que más reacciones mandaron a los demás en toda la noche */
  topFans: { name: string; reactions: number }[];
}

const MIN_VOTES = 2;
const TOP = 3;

/** Tops de la noche. Solo hay "mejores"; nunca una lista de "peores". */
export function tops(history: Performance[], ratingsEnabled: boolean): Tops {
  const sung = history.filter((p) => !p.skipped);

  // Los Map conservan el orden de inserción: primero quien cantó primero.
  const byPerson = new Map<string, { name: string; count: number; reactions: number; first: number }>();
  const credit = (id: string, name: string, p: Performance, i: number) => {
    const prev = byPerson.get(id);
    byPerson.set(id, {
      name,
      count: (prev?.count ?? 0) + 1,
      reactions: (prev?.reactions ?? 0) + p.reactions,
      first: prev?.first ?? i,
    });
  };
  // En un dueto la canción y sus reacciones cuentan para los dos.
  sung.forEach((p, i) => {
    credit(p.participantId, p.name, p, i);
    if (p.partnerId) credit(p.partnerId, p.partnerName ?? '', p, i);
  });
  const people = [...byPerson.values()];

  const sungCount = people.map(({ name, count }) => ({ name, count }));

  const topSongs = sung
    .filter((p) => p.reactions > 0)
    .sort((a, b) => b.reactions - a.reactions)
    .slice(0, TOP);

  const topPeople = people
    .filter((p) => p.reactions > 0)
    .sort((a, b) => b.reactions - a.reactions || a.first - b.first)
    .slice(0, TOP)
    .map(({ name, reactions }) => ({ name, reactions }));

  let bestRated: Tops['bestRated'] = null;
  if (ratingsEnabled) {
    for (const p of sung) {
      if (p.ratingCount < MIN_VOTES) continue;
      const avg = Math.round((p.ratingSum / p.ratingCount) * 10) / 10;
      if (!bestRated || avg > bestRated.avg) bestRated = { ...p, avg };
    }
  }

  // Las porras cuentan aunque la canción se haya saltado: sí las mandaron.
  const byFan = new Map<string, { name: string; reactions: number }>();
  for (const p of history)
    for (const f of p.fans ?? []) {
      const prev = byFan.get(f.participantId);
      byFan.set(f.participantId, { name: f.name, reactions: (prev?.reactions ?? 0) + f.count });
    }
  const topFans = [...byFan.values()]
    .filter((f) => f.reactions > 0)
    .sort((a, b) => b.reactions - a.reactions)
    .slice(0, TOP);

  return { sungCount, topSongs, topPeople, bestRated, topFans };
}

interface CurrentTurn {
  id: string;
  participantId: string;
  singerName: string;
  song: { title: string; dedication?: string; partnerId?: string; partnerName?: string } | null;
  reactions: number;
  fans?: Performance['fans'];
  ratingAvg: number | null;
  ratingCount: number;
}

/**
 * El historial se guarda al pasar al siguiente turno; durante los aplausos la canción
 * recién cantada todavía no está. Para "Así va la noche" ya debe contar.
 */
export function historyWithCurrent(v: { status: string; history: Performance[]; turn: CurrentTurn | null }): Performance[] {
  const t = v.turn;
  if (v.status !== 'celebrating' || !t || !t.song) return v.history;
  return [
    ...v.history,
    {
      turnId: t.id,
      participantId: t.participantId,
      name: t.singerName,
      title: t.song.title,
      ...(t.song.dedication ? { dedication: t.song.dedication } : {}),
      ...(t.song.partnerId ? { partnerId: t.song.partnerId, partnerName: t.song.partnerName } : {}),
      reactions: t.reactions,
      ...(t.fans?.length ? { fans: t.fans } : {}),
      ratingSum: Math.round((t.ratingAvg ?? 0) * t.ratingCount),
      ratingCount: t.ratingCount,
      skipped: false,
    },
  ];
}
