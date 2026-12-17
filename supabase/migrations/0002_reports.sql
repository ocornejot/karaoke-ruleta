-- Reportes de errores enviados desde la tele o el cel. Solo el servidor (service role) lee y escribe.
create table if not exists reports (
  id text primary key,
  created_at timestamptz not null default now(),
  report jsonb not null
);

create index if not exists reports_created_at on reports (created_at desc);

alter table reports enable row level security;
