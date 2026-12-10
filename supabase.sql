-- Invloedrijk Communiceren App, databasescript versie 1.3 (ongewijzigd sinds 1.0)
-- Plak dit geheel in de SQL Editor van Supabase en klik op Run.

create table if not exists public.oefenpogingen (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id text not null,
  oefenvorm text not null,
  stap smallint not null,
  gekozen text not null,
  goed boolean not null,
  zekerheid text,
  eerste_keer boolean not null default false,
  duur_ms integer,
  patroon text,
  gemaakt_op timestamptz not null default now()
);
create index if not exists oefenpogingen_user_idx on public.oefenpogingen (user_id, gemaakt_op desc);

create table if not exists public.itemstatus (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id text not null,
  oefenvorm text not null,
  bak smallint not null default 0,
  volgende timestamptz not null default now(),
  keer_gezien integer not null default 0,
  laatst_goed boolean,
  laatste_zekerheid text,
  bijgewerkt_op timestamptz not null default now(),
  primary key (user_id, item_id, oefenvorm)
);

create table if not exists public.onbruikbaar (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id text not null,
  reden text not null,
  toelichting text,
  gemaakt_op timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Iedere gebruiker ziet en wijzigt alleen zijn eigen gegevens.
alter table public.oefenpogingen enable row level security;
alter table public.itemstatus enable row level security;
alter table public.onbruikbaar enable row level security;

drop policy if exists "eigen pogingen" on public.oefenpogingen;
create policy "eigen pogingen" on public.oefenpogingen
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "eigen status" on public.itemstatus;
create policy "eigen status" on public.itemstatus
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "eigen markeringen" on public.onbruikbaar;
create policy "eigen markeringen" on public.onbruikbaar
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- rechten voor ingelogde gebruikers (RLS bepaalt daarna wélke rijen)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.oefenpogingen, public.itemstatus, public.onbruikbaar to authenticated;
grant usage, select on all sequences in schema public to authenticated;
