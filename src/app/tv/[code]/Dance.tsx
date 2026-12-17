import { BANDS } from '@/lib/sound/useWaitingMusic';

/** Fondo que respira y ecualizador al ritmo de la música de espera (detrás de todo, no estorba). */
export function Dance() {
  return (
    <>
      <div className="beat-bg" aria-hidden />
      <div className="eq" aria-hidden>
        {Array.from({ length: BANDS }, (_, i) => (
          <span key={i} style={{ ['--v' as string]: `var(--b${i}, 0)` }} />
        ))}
      </div>
    </>
  );
}
