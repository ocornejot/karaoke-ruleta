import { Crowd } from './Crowd';
import { StageLights } from './StageLights';

/**
 * Fondo de escenario de las pantallas de la tele: luces tenues y el público abajo.
 * Con la música de espera, el público brinca al ritmo (cada quien con su banda).
 */
export function StageBackdrop({ rays = false }: { rays?: boolean }) {
  return (
    <>
      <StageLights soft rays={rays} focus="38%" />
      <div className="stage-crowd" aria-hidden>
        <Crowd />
      </div>
    </>
  );
}
