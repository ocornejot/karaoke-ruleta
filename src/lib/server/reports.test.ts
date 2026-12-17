import { describe, expect, it } from 'vitest';
import { cleanReport, createMemoryReportStore, MAX_CONTEXT, MAX_TEXT, type Report } from './reports';

const ok = { from: 'cel', code: 'abcd', name: 'Ana', text: '  No se escuchó el vitoreo  ', context: { status: 'lobby', round: 1 } };

describe('cleanReport', () => {
  it('acepta un reporte del cel y lo deja limpio', () => {
    expect(cleanReport(ok, 1000, 'r1')).toEqual({
      id: 'r1',
      at: 1000,
      from: 'cel',
      code: 'ABCD',
      name: 'Ana',
      text: 'No se escuchó el vitoreo',
      context: { status: 'lobby', round: 1 },
    });
  });

  it('desde la tele, sin nombre ni código también sirve', () => {
    expect(cleanReport({ from: 'tv', text: 'algo raro' }, 1, 'r')).toMatchObject({ from: 'tv', text: 'algo raro', context: {} });
  });

  it('rechaza vacío, origen raro o cosas que no son objeto', () => {
    expect(cleanReport({ ...ok, text: '   ' }, 1, 'r')).toBeNull();
    expect(cleanReport({ ...ok, from: 'hacker' }, 1, 'r')).toBeNull();
    expect(cleanReport('hola', 1, 'r')).toBeNull();
    expect(cleanReport(null, 1, 'r')).toBeNull();
  });

  it('recorta textos largos y un contexto enorme', () => {
    const r = cleanReport({ ...ok, text: 'x'.repeat(5000), name: 'n'.repeat(200), context: { big: 'y'.repeat(20000) } }, 1, 'r')!;
    expect(r.text).toHaveLength(MAX_TEXT);
    expect(r.name!.length).toBeLessThanOrEqual(40);
    expect(JSON.stringify(r.context).length).toBeLessThanOrEqual(MAX_CONTEXT);
  });

  it('un código que no es de fiesta se ignora', () => {
    expect(cleanReport({ ...ok, code: 'no es código' }, 1, 'r')!.code).toBeUndefined();
  });
});

describe('memoria de reportes', () => {
  it('lista del más nuevo al más viejo, con límite', async () => {
    const store = createMemoryReportStore();
    for (let i = 1; i <= 3; i++) await store.add({ ...(cleanReport(ok, i, `r${i}`) as Report) });
    expect((await store.list(10)).map((r) => r.id)).toEqual(['r3', 'r2', 'r1']);
    expect(await store.list(2)).toHaveLength(2);
  });
});
