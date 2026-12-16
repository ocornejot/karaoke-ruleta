/**
 * Junta los toques de reacciones: el primero sale de inmediato y los que llegan
 * durante el siguiente intervalo se mandan juntos al terminarlo.
 */
export function createBatcher(send: (emojis: string[]) => void, intervalMs = 1000) {
  let pending: string[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const tick = () => {
    if (pending.length === 0) {
      timer = null;
      return;
    }
    send(pending);
    pending = [];
    timer = setTimeout(tick, intervalMs);
  };

  return {
    push(emoji: string) {
      if (timer) {
        pending.push(emoji);
        return;
      }
      send([emoji]);
      timer = setTimeout(tick, intervalMs);
    },
    flush() {
      if (pending.length === 0) return;
      send(pending);
      pending = [];
    },
  };
}
