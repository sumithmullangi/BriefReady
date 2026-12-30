begin;
create table public.briefready_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 524288),
  blockers integer not null check (blockers >= 0),
  completed integer not null check (completed >= 0),
  total integer not null check (total >= completed),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
create index briefready_owner_updated on public.briefready_projects(owner_id,updated_at desc);
alter table public.briefready_projects enable row level security;
revoke all on public.briefready_projects from public, anon, authenticated;
grant select, insert, update, delete on public.briefready_projects to authenticated;
create policy own_projects on public.briefready_projects for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
commit;
