/**
 * Aplausos sintetizados con Web Audio (sin archivos de audio):
 * cientos de "palmadas" cortas de ruido filtrado + un murmullo de fondo.
 */
export function playApplause(ctx: AudioContext, durationMs = 4000): void {
  const seconds = durationMs / 1000;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.floor(rate * seconds), rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    const claps = Math.floor(220 * seconds);
    for (let c = 0; c < claps; c++) {
      // más densidad al principio, se apaga al final
      const t = Math.pow(Math.random(), 1.6) * seconds;
      const start = Math.floor(t * rate);
      const len = Math.floor(rate * (0.012 + Math.random() * 0.02));
      const gain = (0.25 + Math.random() * 0.35) * (1 - t / seconds);
      for (let i = 0; i < len && start + i < data.length; i++) {
        data[start + i] += (Math.random() * 2 - 1) * gain * Math.exp(-i / (len / 4));
      }
    }
    // murmullo
    for (let i = 0; i < data.length; i++) {
      const env = Math.min(1, i / (rate * 0.2)) * (1 - i / data.length);
      data[i] += (Math.random() * 2 - 1) * 0.04 * env;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1600;
  band.Q.value = 0.6;
  const out = ctx.createGain();
  out.gain.value = 0.9;
  src.connect(band).connect(out).connect(ctx.destination);
  src.start();
}
