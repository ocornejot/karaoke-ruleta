import type { Award } from '@/lib/party/awards';
import { letters } from './letters';

/**
 * Parte `text` en renglones de hasta `maxWidth`, entre palabras. Si no cabe en `maxLines`,
 * el último renglón se corta con "…" (y una palabra que sola no cabe, también).
 */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number, maxLines: number): string[] {
  const cut = (s: string) => {
    if (measure(s) <= maxWidth) return s;
    const chars = letters(s);
    while (chars.length > 0 && measure(`${chars.join('').trimEnd()}…`) > maxWidth) chars.pop();
    return `${chars.join('').trimEnd()}…`;
  };
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let i = 0;
  while (i < words.length) {
    // Último renglón permitido: todo lo que falta, cortado si hace falta.
    if (lines.length === maxLines - 1) {
      lines.push(cut(words.slice(i).join(' ')));
      break;
    }
    let line = words[i++];
    while (i < words.length && measure(`${line} ${words[i]}`) <= maxWidth) line = `${line} ${words[i++]}`;
    lines.push(cut(line));
  }
  return lines;
}

export interface Summary {
  awards: Award[];
  code: string;
  date: Date;
  /** cuántas personas cantaron y cuántas canciones hubo */
  singers: number;
  songs: number;
}

const W = 1080;
const H = 1350;
const C = { stage: '#14081f', stage2: '#2a1046', ink: '#fbf3ff', muted: '#b9a3cc', pink: '#ff3d8b', amber: '#ffb627', cyan: '#3de0ff' };

/** La fuente de la app (next/font le pone un nombre propio): se toma de la página. */
function fontOf(varName: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

/** Dibuja la imagen del resumen de la noche (1080×1350, la que mejor se ve en WhatsApp e Instagram). */
export async function renderSummary(s: Summary): Promise<Blob> {
  await document.fonts?.ready;
  const display = fontOf('--font-display', 'system-ui, sans-serif');
  const body = fontOf('--font-body', 'system-ui, sans-serif');
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;

  // Fondo de escenario: degradado, rayos dorados y un foco rosa.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.stage2);
  bg.addColorStop(1, C.stage);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, 170);
  for (let i = 0; i < 24; i++) {
    g.rotate((Math.PI * 2) / 24);
    g.fillStyle = i % 2 ? 'rgba(255,182,39,0.07)' : 'rgba(255,61,139,0.05)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-90, 1600);
    g.lineTo(90, 1600);
    g.fill();
  }
  g.restore();
  const glow = g.createRadialGradient(W / 2, 170, 0, W / 2, 170, 520);
  glow.addColorStop(0, 'rgba(255,61,139,0.35)');
  glow.addColorStop(1, 'rgba(255,61,139,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';

  // Encabezado
  g.font = `800 44px ${display}`;
  g.fillStyle = C.pink;
  g.fillText('Karaoke Ruleta', W / 2, 92);
  g.font = `900 96px ${display}`;
  const gold = g.createLinearGradient(0, 120, 0, 220);
  gold.addColorStop(0, '#fff6d6');
  gold.addColorStop(1, C.amber);
  g.fillStyle = C.pink;
  g.fillText('Premios de la noche', W / 2 + 4, 208);
  g.fillStyle = gold;
  g.fillText('Premios de la noche', W / 2, 202);
  g.font = `500 32px ${body}`;
  g.fillStyle = C.muted;
  const when = s.date.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  g.fillText(`${when} · ${s.singers} ${s.singers === 1 ? 'cantante' : 'cantantes'} · ${s.songs} ${s.songs === 1 ? 'canción' : 'canciones'}`, W / 2, 262);

  // Premios: hasta 8 tarjetas (una columna si son pocos, dos si son más).
  const list = s.awards.slice(0, 8);
  const cols = list.length <= 3 ? 1 : 2;
  const rows = Math.ceil(list.length / cols);
  const top = 310;
  const bottom = H - 120;
  const gap = 24;
  const cardW = cols === 1 ? W - 160 : (W - 120 - gap) / 2;
  const cardH = Math.min(300, (bottom - top - gap * (rows - 1)) / Math.max(rows, 1));
  const startY = top + (bottom - top - (rows * cardH + gap * (rows - 1))) / 2;
  list.forEach((a, i) => {
    const col = cols === 1 ? 0 : i % 2;
    const row = cols === 1 ? i : Math.floor(i / 2);
    // La última sola en dos columnas va centrada.
    const alone = cols === 2 && i === list.length - 1 && list.length % 2 === 1;
    const x = cols === 1 ? 80 : alone ? (W - cardW) / 2 : 60 + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.strokeStyle = 'rgba(255,182,39,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, cardW, cardH, 28);
    g.fill();
    g.stroke();

    const cx = x + cardW / 2;
    const scale = cardH / 300;
    let yy = y + 78 * scale;
    g.font = `${Math.round(60 * scale)}px ${body}`;
    // Los emojis toman la transparencia del color de relleno: se dibujan con blanco sólido.
    g.fillStyle = '#ffffff';
    g.fillText(a.icon, cx, yy);
    yy += 50 * scale;
    g.font = `700 ${Math.round(30 * scale)}px ${display}`;
    g.fillStyle = C.amber;
    g.fillText(a.title, cx, yy);
    yy += 62 * scale;
    // El nombre se achica hasta caber; solo si ni así, se corta con "…".
    let size = Math.round(56 * scale);
    g.font = `900 ${size}px ${display}`;
    while (size > 30 * scale && g.measureText(a.name).width > cardW - 40) {
      size -= 2;
      g.font = `900 ${size}px ${display}`;
    }
    g.fillStyle = C.ink;
    const name = wrapText((t) => g.measureText(t).width, a.name, cardW - 40, 1)[0];
    g.fillText(name, cx, yy);
    yy += 46 * scale;
    g.font = `500 ${Math.round(28 * scale)}px ${body}`;
    g.fillStyle = C.muted;
    for (const line of wrapText((t) => g.measureText(t).width, a.detail, cardW - 48, 2)) {
      g.fillText(line, cx, yy);
      yy += 36 * scale;
    }
  });

  // Pie
  g.font = `600 30px ${body}`;
  g.fillStyle = C.cyan;
  g.fillText(`🎤 Fiesta ${s.code} · ${location.host}`, W / 2, H - 56);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'));
}
