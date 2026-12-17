import 'server-only';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Report, ReportStore } from './reports';

/** Sin Supabase (desarrollo en la compu): se guardan en reportes/reportes.jsonl para no perderlos al reiniciar. */
function createFileReportStore(file: string): ReportStore {
  return {
    async add(report) {
      await mkdir(path.dirname(file), { recursive: true });
      await appendFile(file, JSON.stringify(report) + '\n', 'utf8');
    },
    async list(limit) {
      const raw = await readFile(file, 'utf8').catch(() => '');
      const items: Report[] = [];
      for (const line of raw.split('\n')) {
        try {
          if (line.trim()) items.push(JSON.parse(line) as Report);
        } catch {
          /* línea rota: se salta */
        }
      }
      return items.slice(-limit).reverse();
    },
  };
}

function createSupabaseReportStore(url: string, key: string): ReportStore {
  const db = createClient(url, key, { auth: { persistSession: false } });
  return {
    async add(report) {
      const { error } = await db.from('reports').insert({ id: report.id, created_at: new Date(report.at).toISOString(), report });
      if (error) throw error;
    },
    async list(limit) {
      const { data, error } = await db.from('reports').select('report').order('created_at', { ascending: false }).limit(limit);
      if (error) throw error;
      return (data ?? []).map((r) => r.report as Report);
    },
  };
}

const g = globalThis as unknown as { __karaokeReports?: ReportStore };

export function getReportStore(): ReportStore {
  if (g.__karaokeReports) return g.__karaokeReports;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  g.__karaokeReports = url && key ? createSupabaseReportStore(url, key) : createFileReportStore(path.join(process.cwd(), 'reportes', 'reportes.jsonl'));
  return g.__karaokeReports;
}

/** En producción, si hay REPORTS_KEY, solo con ?k=… se pueden leer. */
export function canReadReports(k: string | undefined): boolean {
  const need = process.env.REPORTS_KEY;
  return !need || k === need;
}
