import { playApplause } from './applause';

export type SfxName = 'redoble' | 'final' | 'anuncio';

const buffers = new Map<SfxName, Promise<AudioBuffer>>();

function load(ctx: AudioContext, name: SfxName): Promise<AudioBuffer> {
  let p = buffers.get(name);
  if (!p) {
    p = fetch(`/sounds/${name}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(`sin sonido ${name}`);
        return r.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data));
    p.catch(() => buffers.delete(name));
    buffers.set(name, p);
  }
  return p;
}

/** Precarga los sonidos para que el primero no llegue tarde. */
export function preloadSfx(ctx: AudioContext): void {
  for (const name of ['redoble', 'final', 'anuncio'] as const) void load(ctx, name).catch(() => {});
}

/** Toca un sonido real; si no carga, cae a los aplausos sintéticos (o silencio para el redoble). */
export async function playSfx(ctx: AudioContext, name: SfxName, volume = 1): Promise<void> {
  try {
    const buffer = await load(ctx, name);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    if (name !== 'redoble') playApplause(ctx, name === 'final' ? 5000 : 2000);
  }
}
