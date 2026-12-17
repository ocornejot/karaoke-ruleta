/**
 * El público en silueta, de espaldas, frente al escenario: tres filas de cabezas y hombros,
 * brazos en alto y celulares con la lámpara prendida. Todo es SVG dibujado aquí (no hay fotos):
 * se ve igual sin internet y escala a cualquier pantalla.
 *
 * - `cheer`: todos brincan y agitan los brazos (aplausos del ¡Bravo!).
 * - sin `cheer`: cada quien brinca con una banda de la música de espera (--b0..--b15); sin música, quietos.
 */
export function Crowd({ cheer = false, className = '', lights = true }: { cheer?: boolean; className?: string; lights?: boolean }) {
  const rows = CROWD;
  return (
    <svg
      className={`crowd ${cheer ? 'crowd-cheer' : ''} ${className}`}
      // El dibujo es mucho más ancho que cualquier pantalla: al ajustarse se recorta por los lados,
      // nunca por arriba (así ninguna cabeza ni brazo sale mocho).
      viewBox={`0 ${TOP} ${W} ${H - TOP}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      <defs>
        <filter id="crowd-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <linearGradient id="crowd-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1858" />
          <stop offset="1" stopColor="#1c0a2c" />
        </linearGradient>
        <linearGradient id="crowd-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24103a" />
          <stop offset="1" stopColor="#12071d" />
        </linearGradient>
        <linearGradient id="crowd-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120720" />
          <stop offset="1" stopColor="#07030c" />
        </linearGradient>
      </defs>
      {rows.map((row, r) => (
        <g key={r} fill={`url(#crowd-${ROWS[r].tone})`}>
          {row.map((p, i) => (
            <g key={i} className="crowd-person" style={{ ['--v' as string]: `var(--b${p.band}, 0)`, ['--d' as string]: `${p.delay}s`, ['--hop' as string]: `${p.hop}px` }}>
              {p.arms.map((a, k) => (
                <g key={k} className={a.wave ? 'crowd-arm' : undefined} style={{ transformOrigin: `${a.x}px ${a.y}px`, ['--d' as string]: `${p.delay + k * 0.15}s` }}>
                  <line x1={a.x} y1={a.y} x2={a.hx} y2={a.hy} stroke={`url(#crowd-${ROWS[r].tone})`} strokeWidth={r1(p.r * 0.62)} strokeLinecap="round" />
                  <circle cx={a.hx} cy={a.hy} r={r1(p.r * 0.38)} />
                  {lights && a.phone && (
                    <>
                      <circle className="crowd-light" cx={a.hx} cy={r1(a.hy - p.r * 0.55)} r={r1(p.r * 0.9)} fill="#fff3c4" filter="url(#crowd-glow)" style={{ ['--d' as string]: `${p.delay}s` }} />
                      <rect x={r1(a.hx - p.r * 0.22)} y={r1(a.hy - p.r * 0.95)} width={r1(p.r * 0.44)} height={r1(p.r * 0.7)} rx={r1(p.r * 0.08)} fill="#fffbe8" />
                    </>
                  )}
                </g>
              ))}
              <rect x={r1(p.x - p.r * 1.45)} y={r1(p.y + p.r * 0.85)} width={r1(p.r * 2.9)} height={H} rx={r1(p.r * 0.9)} />
              <circle cx={p.x} cy={p.y} r={p.r} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

const W = 2800;
const H = 360;
// de atrás hacia adelante: más chicos y más claros atrás (perspectiva)
const ROWS = [
  { tone: 'back', r: 17, y: 205, gap: 46, raise: 0.35, phone: 0.3 },
  { tone: 'mid', r: 23, y: 250, gap: 64, raise: 0.4, phone: 0.25 },
  { tone: 'front', r: 31, y: 305, gap: 92, raise: 0.45, phone: 0.2 },
] as const;

/** Azar fijo con enteros (Math.sin no da exactamente lo mismo en el servidor y en el navegador). */
function rnd(i: number) {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const r1 = (x: number) => Math.round(x * 10) / 10;

type Arm = { x: number; y: number; hx: number; hy: number; wave: boolean; phone: boolean };
type Person = { x: number; y: number; r: number; band: number; delay: number; hop: number; arms: Arm[] };

/** Acomoda al público con azar fijo (igual en cada render y en cada pantalla). */
function crowdRows(): Person[][] {
  let n = 0;
  return ROWS.map((row, ri) => {
    const people: Person[] = [];
    const offset = ri % 2 ? row.gap / 2 : 0;
    for (let x = -row.gap + offset; x < W + row.gap; x += row.gap) {
      const s = ++n;
      const r = r1(row.r * (0.85 + rnd(s) * 0.3));
      const px = r1(x + (rnd(s + 1) - 0.5) * row.gap * 0.45);
      const py = r1(row.y + (rnd(s + 2) - 0.5) * row.r * 0.8);
      const arms: Arm[] = [];
      const shoulderY = py + r * 1.25;
      if (rnd(s + 3) < row.raise) {
        const both = rnd(s + 4) < 0.45;
        const sides = both ? [-1, 1] : [rnd(s + 5) < 0.5 ? -1 : 1];
        for (const side of sides) {
          const reach = r * (2.6 + rnd(s + 6 + side) * 0.9);
          const spread = both ? 0.55 : 0.25 + rnd(s + 8) * 0.35;
          arms.push({
            x: r1(px + side * r * 1.1),
            y: r1(shoulderY),
            hx: r1(px + side * r * (1.1 + spread * 2.2)),
            hy: r1(shoulderY - reach),
            wave: true,
            phone: !both && rnd(s + 9) < row.phone / row.raise,
          });
        }
      }
      people.push({ x: px, y: py, r, band: Math.floor(rnd(s + 10) * 11), delay: +(rnd(s + 11) * 0.6).toFixed(2), hop: Math.round(r * (0.5 + rnd(s + 12) * 0.5)), arms });
    }
    return people;
  });
}

const CROWD = crowdRows();
/** Lo más alto del dibujo (celulares y brazos en alto, con todo y brinco) más un margen. */
const TOP = Math.floor(
  Math.min(
    ...CROWD.flat().map((p) => Math.min(p.y - p.r, ...p.arms.map((a) => a.hy - p.r * 1.5)) - p.hop * 1.5),
  ) - 6,
);
