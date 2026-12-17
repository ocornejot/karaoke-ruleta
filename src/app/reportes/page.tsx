import { Suspense } from 'react';
import { canReadReports, type Report } from '@/lib/server/reports';
import { getReportStore } from '@/lib/server/reportStores';

export const metadata = { title: 'Reportes de errores · Karaoke Ruleta' };

export default function Page(props: PageProps<'/reportes'>) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <h1 className="font-display text-3xl font-extrabold">🐞 Reportes de errores</h1>
      <Suspense fallback={<p className="text-muted">Cargando…</p>}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function List({ searchParams }: { searchParams: PageProps<'/reportes'>['searchParams'] }) {
  const k = (await searchParams).k;
  if (!canReadReports(typeof k === 'string' ? k : undefined)) return <p className="text-muted">Falta la llave para ver los reportes.</p>;
  const reports = await getReportStore().list(200);
  if (reports.length === 0) return <p className="text-muted">Todavía no hay reportes. 🎉</p>;
  return (
    <ol className="flex flex-col gap-4">
      {reports.map((r) => (
        <Item key={r.id} r={r} />
      ))}
    </ol>
  );
}

function Item({ r }: { r: Report }) {
  const when = new Date(r.at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Mexico_City' });
  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-card p-4 ring-1 ring-white/10">
      <p className="text-sm text-muted">
        {when} · {r.from === 'tv' ? '📺 Tele' : '📱 Cel'}
        {r.code && ` · fiesta ${r.code}`}
        {r.name && ` · ${r.name}`}
      </p>
      <p className="whitespace-pre-wrap text-lg">{r.text}</p>
      {Object.keys(r.context).length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Detalles técnicos</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-black/30 p-3 text-xs">{JSON.stringify(r.context, null, 2)}</pre>
        </details>
      )}
    </li>
  );
}
