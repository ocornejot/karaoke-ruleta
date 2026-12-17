import { cleanReport } from '@/lib/server/reports';
import { getReportStore } from '@/lib/server/reportStores';

/** Recibe un reporte de error de la tele o del cel. */
export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    /* cuerpo inválido */
  }
  const report = cleanReport(body, Date.now(), crypto.randomUUID());
  if (!report) return Response.json({ error: 'invalid' }, { status: 400 });
  try {
    await getReportStore().add(report);
  } catch (e) {
    console.error('No se pudo guardar el reporte', e);
    return Response.json({ error: 'network' }, { status: 502 });
  }
  console.warn(`🐞 Reporte (${report.from}${report.code ? ` · ${report.code}` : ''}${report.name ? ` · ${report.name}` : ''}): ${report.text}`);
  return Response.json({ ok: true });
}
