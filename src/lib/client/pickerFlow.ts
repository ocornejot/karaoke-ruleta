/**
 * Los pasos para apartar canción, uno a la vez (para quien no le sabe mucho al cel):
 *   inicio → buscar → (catálogo) → confirmar
 *                   → (YouTube) → instrucciones → pegar link → confirmar
 */
export type Step = 'start' | 'search' | 'youtube' | 'paste' | 'confirm';

export interface Flow {
  step: Step;
  via: 'catalog' | 'youtube' | null;
  /** tocó "Abrir YouTube": al regresar a la app se pasa solo a pegar el link */
  leftForYoutube: boolean;
  /** "Paso n de m" (null mientras no se sabe el camino) */
  progress: { n: number; of: number } | null;
}

export type FlowEvent =
  | { type: 'open' }
  | { type: 'pickCatalog' }
  | { type: 'toYoutube' }
  | { type: 'openedYoutube' }
  | { type: 'cameBack' }
  | { type: 'toPaste' }
  | { type: 'gotLink' }
  | { type: 'back' }
  | { type: 'done' };

export const START: Flow = { step: 'start', via: null, leftForYoutube: false, progress: null };

function at(step: Step, via: Flow['via'], leftForYoutube = false): Flow {
  const order: Record<string, Step[]> = { catalog: ['search', 'confirm'], youtube: ['search', 'youtube', 'paste', 'confirm'] };
  const path = via ? order[via] : null;
  const progress = path && step !== 'search' ? { n: path.indexOf(step) + 1, of: path.length } : null;
  return { step, via, leftForYoutube, progress };
}

export function flow(f: Flow, e: FlowEvent): Flow {
  switch (e.type) {
    case 'open':
      return at('search', null);
    case 'pickCatalog':
      return at('confirm', 'catalog');
    case 'toYoutube':
      return at('youtube', 'youtube');
    case 'openedYoutube':
      return f.step === 'youtube' ? { ...f, leftForYoutube: true } : f;
    case 'cameBack':
      return f.step === 'youtube' && f.leftForYoutube ? at('paste', 'youtube') : f;
    case 'toPaste':
      return at('paste', 'youtube');
    case 'gotLink':
      return f.step === 'paste' ? at('confirm', 'youtube') : f;
    case 'back':
      if (f.step === 'confirm') return f.via === 'youtube' ? at('paste', 'youtube') : at('search', null);
      if (f.step === 'paste') return at('youtube', 'youtube');
      if (f.step === 'youtube') return at('search', null);
      return START;
    case 'done':
      return START;
  }
}

/** Al regresar desde confirmar por YouTube hay que borrar el link: si sigue ahí, la pantalla regresa sola a confirmar. */
export function backClearsLink(f: Flow): boolean {
  return f.step === 'confirm' && f.via === 'youtube';
}
