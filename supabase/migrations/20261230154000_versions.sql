begin;
create table public.brief_versions(
 project_id uuid not null references public.briefready_projects(id) on delete cascade,
 revision integer not null,
 title text not null,
 updated_at timestamptz not null,
 blockers integer not null,
 completed integer not null,
 total integer not null,
 snapshot jsonb not null,
 primary key(project_id,revision)
);
alter table public.brief_versions enable row level security;
revoke all on public.brief_versions from public,anon,authenticated;
grant select on public.brief_versions to authenticated;
create policy read_my_versions on public.brief_versions for select to authenticated using
(exists(select from public.briefready_projects p where p.id=project_id and p.owner_id=(select auth.uid())));
create function brief_private.archive_project() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.id<>old.id or new.owner_id<>old.owner_id or new.revision<>old.revision+1 then
  raise exception 'Expected next revision';
 end if;
 insert into public.brief_versions(project_id,revision,title,updated_at,blockers,completed,total,snapshot)
 values(old.id,old.revision,old.title,old.updated_at,old.blockers,old.completed,old.total,old.snapshot);
 new.updated_at:=now();
 return new;
end $$;
revoke execute on function brief_private.archive_project() from public,anon,authenticated;
create trigger archive_before_save before update on public.briefready_projects
for each row execute function brief_private.archive_project();
commit;
