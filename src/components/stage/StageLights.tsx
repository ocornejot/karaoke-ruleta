/**
 * Luces del escenario, detrás de todo: neblina de colores, dos reflectores que barren desde arriba
 * y (opcional) rayos dorados que giran despacio. `soft` para pantallas donde hay que leer mucho.
 */
export function StageLights({ rays = false, soft = false, focus = '44%' }: { rays?: boolean; soft?: boolean; focus?: string }) {
  return (
    <div className={`stage-lights ${soft ? 'stage-soft' : ''}`} style={{ ['--focus' as string]: focus }} aria-hidden>
      <div className="stage-haze" />
      {rays && <div className="stage-rays" />}
      <div className="stage-spot stage-spot-l" />
      <div className="stage-spot stage-spot-r" />
    </div>
  );
}
