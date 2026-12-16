import type { Performance } from './types';

export interface Tops {
  mostSung: { name: string; count: number }[];
  mostReacted: Performance | null;
  bestRated: (Performance & { avg: number }) | null;
}

const MIN_VOTES = 2;

/** Tops de la noche. Solo hay "mejores"; nunca una lista de "peores". */
export function tops(history: Performance[], ratingsEnabled: boolean): Tops {
  const sung = history.filter((p) => !p.skipped);

  const byPerson = new Map<string, { name: string; count: number; first: number }>();
  sung.forEach((p, i) => {
    const prev = byPerson.get(p.participantId);
    byPerson.set(p.participantId, { name: p.name, count: (prev?.count ?? 0) + 1, first: prev?.first ?? i });
  });
  const mostSung = [...byPerson.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, 3)
    .map(({ name, count }) => ({ name, count }));

  const mostReacted = sung.reduce<Performance | null>((best, p) => (p.reactions > (best?.reactions ?? 0) ? p : best), null);

  let bestRated: Tops['bestRated'] = null;
  if (ratingsEnabled) {
    for (const p of sung) {
      if (p.ratingCount < MIN_VOTES) continue;
      const avg = Math.round((p.ratingSum / p.ratingCount) * 10) / 10;
      if (!bestRated || avg > bestRated.avg) bestRated = { ...p, avg };
    }
  }

  return { mostSung, mostReacted, bestRated };
}
