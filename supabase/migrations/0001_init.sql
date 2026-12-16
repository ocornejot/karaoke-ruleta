-- Karaoke fase 1. Solo el servidor (service role) lee y escribe: RLS activado sin políticas.
create extension if not exists pg_trgm;

create table if not exists sessions (
  code text primary key,
  host_key_hash text not null,
  state jsonb not null,
  version int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists catalog (
  video_id text primary key,
  title text not null,
  channel text not null,
  thumbnail text not null,
  search_text text not null,
  times_picked int not null default 0,
  valid boolean not null default true,
  source text not null default 'user',
  checked_at timestamptz not null default now()
);

create index if not exists catalog_search on catalog using gin (search_text gin_trgm_ops);

alter table sessions enable row level security;
alter table catalog enable row level security;

create or replace function catalog_record_pick(vid text) returns void
language sql as $$
  update catalog set times_picked = times_picked + 1 where video_id = vid;
$$;
