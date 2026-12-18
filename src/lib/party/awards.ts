import { tops } from './tops';
import type { Performance } from './types';

/** Un premio de la noche. Solo hay premios buenos: nunca "el peor". */
export interface Award {
  key: 'ovation' | 'voice' | 'song' | 'soul' | 'brave' | 'duet' | 'heart';
  icon: string;
  title: string;
  name: string;
  detail: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Los premios del resumen final, en orden fijo. Un premio sin ganador claro no sale. */
export function awards(history: Performance[], ratingsEnabled: boolean): Award[] {
  const sung = history.filter((p) => !p.skipped);
  if (sung.length === 0) return [];
  const t = tops(history, ratingsEnabled);
  const out: Award[] = [];

  const star = t.topPeople[0];
  if (star) out.push({ key: 'ovation', icon: '🔥', title: 'Ovación de la noche', name: star.name, detail: plural(star.reactions, 'reacción', 'reacciones') });

  if (t.bestRated)
    out.push({ key: 'voice', icon: '⭐', title: 'La voz de la noche', name: t.bestRated.name, detail: `★ ${t.bestRated.avg.toFixed(1)} con «${t.bestRated.title}»` });

  const hit = t.topSongs[0];
  if (hit) out.push({ key: 'song', icon: '🎶', title: 'La canción de la noche', name: hit.name, detail: `«${hit.title}» · ${plural(hit.reactions, 'reacción', 'reacciones')}` });

  const fan = t.topFans[0];
  if (fan) out.push({ key: 'soul', icon: '📣', title: 'El alma de la fiesta', name: fan.name, detail: `mandó ${plural(fan.reactions, 'reacción', 'reacciones')}` });

  // El que más cantó (desde 2): en empate, quien cantó primero. t.sungCount ya viene en ese orden.
  const brave = t.sungCount.reduce<(typeof t.sungCount)[number] | null>((best, p) => (!best || p.count > best.count ? p : best), null);
  if (brave && brave.count >= 2) out.push({ key: 'brave', icon: '🎤', title: 'Pura valentía', name: brave.name, detail: `cantó ${plural(brave.count, 'canción', 'canciones')}` });

  const duet = sung.filter((p) => p.partnerId && p.reactions > 0).sort((a, b) => b.reactions - a.reactions)[0];
  if (duet)
    out.push({
      key: 'duet',
      icon: '🤝',
      title: 'Dueto estrella',
      name: `${duet.name} y ${duet.partnerName ?? ''}`.trim(),
      detail: `«${duet.title}» · ${plural(duet.reactions, 'reacción', 'reacciones')}`,
    });

  const gifts = new Map<string, { name: string; titles: string[] }>();
  for (const p of sung.filter((x) => x.dedication)) {
    const prev = gifts.get(p.participantId);
    gifts.set(p.participantId, { name: p.name, titles: [...(prev?.titles ?? []), p.title] });
  }
  const giver = [...gifts.values()].reduce<{ name: string; titles: string[] } | null>((best, g) => (!best || g.titles.length > best.titles.length ? g : best), null);
  if (giver)
    out.push({
      key: 'heart',
      icon: '🎁',
      title: 'Detallazo de la noche',
      name: giver.name,
      detail: giver.titles.length === 1 ? `dedicó «${giver.titles[0]}»` : `dedicó ${giver.titles.length} canciones`,
    });

  return out;
}
