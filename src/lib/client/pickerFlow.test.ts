import { describe, expect, it } from 'vitest';
import { backClearsLink, flow, START, type Flow, type FlowEvent } from './pickerFlow';

const run = (...events: FlowEvent[]): Flow => events.reduce(flow, START);

describe('pasos para apartar canción', () => {
  it('empieza con un solo botón y al tocarlo pasa a buscar', () => {
    expect(START.step).toBe('start');
    expect(run({ type: 'open' }).step).toBe('search');
  });

  it('del catálogo: tocar una canción lleva directo a confirmar; atrás regresa a buscar', () => {
    const f = run({ type: 'open' }, { type: 'pickCatalog' });
    expect(f).toMatchObject({ step: 'confirm', via: 'catalog' });
    expect(flow(f, { type: 'back' }).step).toBe('search');
  });

  it('YouTube: buscar → instrucciones → (se fue a YouTube y regresó) → pegar link solo', () => {
    let f = run({ type: 'open' }, { type: 'toYoutube' });
    expect(f).toMatchObject({ step: 'youtube', via: 'youtube' });
    // regresar a la app sin haber abierto YouTube no mueve nada
    expect(flow(f, { type: 'cameBack' }).step).toBe('youtube');
    f = flow(f, { type: 'openedYoutube' });
    f = flow(f, { type: 'cameBack' });
    expect(f.step).toBe('paste');
  });

  it('"Ya copié el link" también lleva a pegar', () => {
    expect(run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }).step).toBe('paste');
  });

  it('con un link válido pasa a confirmar; atrás desde confirmar regresa a pegar', () => {
    const f = run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }, { type: 'gotLink' });
    expect(f.step).toBe('confirm');
    expect(flow(f, { type: 'back' }).step).toBe('paste');
  });

  it('atrás: pegar → YouTube → buscar → inicio', () => {
    let f = run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' });
    f = flow(f, { type: 'back' });
    expect(f.step).toBe('youtube');
    f = flow(f, { type: 'back' });
    expect(f.step).toBe('search');
    expect(flow(f, { type: 'back' })).toEqual(START);
  });

  it('al apartar regresa al inicio, limpio', () => {
    expect(run({ type: 'open' }, { type: 'pickCatalog' }, { type: 'done' })).toEqual(START);
  });

  it('progreso: por catálogo son 2 pasos, por YouTube 4', () => {
    expect(run({ type: 'open' }).progress).toBeNull();
    expect(run({ type: 'open' }, { type: 'pickCatalog' }).progress).toEqual({ n: 2, of: 2 });
    expect(run({ type: 'open' }, { type: 'toYoutube' }).progress).toEqual({ n: 2, of: 4 });
    expect(run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }).progress).toEqual({ n: 3, of: 4 });
    expect(run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }, { type: 'gotLink' }).progress).toEqual({ n: 4, of: 4 });
  });
});

describe('regresar desde confirmar', () => {
  it('por YouTube ("No, pegar otro link") borra el link: si no, el mismo link la regresa sola a confirmar', () => {
    const f = run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }, { type: 'gotLink' });
    expect(backClearsLink(f)).toBe(true);
  });

  it('del catálogo, o en otros pasos, no hay link que borrar', () => {
    expect(backClearsLink(run({ type: 'open' }, { type: 'pickCatalog' }))).toBe(false);
    expect(backClearsLink(run({ type: 'open' }, { type: 'toYoutube' }, { type: 'toPaste' }))).toBe(false);
  });
});
