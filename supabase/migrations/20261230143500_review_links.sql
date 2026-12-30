begin;
create schema if not exists brief_private;
create table public.brief_links(
 token uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.briefready_projects(id) on delete cascade,
 revision integer not null,
 body text not null check(char_length(body) between 1 and 100000),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 revoked boolean not null default false,
 decision text, feedback text, responded_at timestamptz
);
create unique index brief_active on public.brief_links(project_id) where not revoked;
alter table public.brief_links enable row level security;
revoke all on public.brief_links from public,anon,authenticated;
grant select,insert(project_id,revision,body),update(revoked) on public.brief_links to authenticated;
create policy own_read on public.brief_links for select to authenticated using
(exists(select from public.briefready_projects p where p.id=project_id and p.owner_id=auth.uid()));
create policy own_create on public.brief_links for insert to authenticated with check
(exists(select from public.briefready_projects p where p.id=project_id and p.owner_id=auth.uid() and p.revision=brief_links.revision));
create policy own_stop on public.brief_links for update to authenticated using
(not revoked and exists(select from public.briefready_projects p where p.id=project_id and p.owner_id=auth.uid())) with check(revoked);
create function brief_private.review_link(k uuid,d text,f text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r record;
begin
 select l.*,p.blockers into r from public.brief_links l join public.briefready_projects p
 on p.id=l.project_id and p.revision=l.revision
 where l.token=k and not l.revoked and l.expires_at>now() for update of l,p;
 if not found then return null; end if;
 if d is not null then
  if r.decision is not null or d not in ('approve','clarify') or (d='approve' and r.blockers>0)
   or char_length(coalesce(f,''))>3000 or (d='clarify' and coalesce(f,'') !~ '[^[:space:]]')
   then return null; end if;
  update public.brief_links set decision=d,feedback=case when d='clarify' then f end,responded_at=now() where token=k;
  r.decision:=d;
 end if;
 return jsonb_build_object('body',r.body,'revision',r.revision,'blockers',r.blockers,'answered',r.decision is not null);
end $$;
create function public.brief_review(k uuid,d text,f text) returns jsonb language sql security invoker set search_path=''
as $$ select brief_private.review_link(k,d,f) $$;
revoke execute on function brief_private.review_link(uuid,text,text), public.brief_review(uuid,text,text) from public;
grant usage on schema brief_private to anon,authenticated;
grant execute on function brief_private.review_link(uuid,text,text), public.brief_review(uuid,text,text) to anon,authenticated;
commit;
