-- Memory view counts: denormalized counter + per-viewer dedupe (account or anonymous session).

alter table public.memories
  add column if not exists view_count integer not null default 0;

alter table public.memories
  drop constraint if exists memories_view_count_nonneg;

alter table public.memories
  add constraint memories_view_count_nonneg check (view_count >= 0);

create table if not exists public.memory_views (
  memory_id uuid not null references public.memories (id) on delete cascade,
  viewer_profile_id uuid references public.profiles (id) on delete cascade,
  viewer_session_id text,
  created_at timestamptz not null default now(),
  constraint memory_views_actor_chk check (
    viewer_profile_id is not null
    or (viewer_session_id is not null and char_length(viewer_session_id) >= 8)
  )
);

create unique index if not exists memory_views_profile_uidx
  on public.memory_views (memory_id, viewer_profile_id)
  where viewer_profile_id is not null;

create unique index if not exists memory_views_session_uidx
  on public.memory_views (memory_id, viewer_session_id)
  where viewer_profile_id is null;

create or replace function public.memory_view_count_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.memories
  set view_count = view_count + 1
  where id = new.memory_id;
  return new;
end;
$$;

drop trigger if exists memory_views_count_ins on public.memory_views;
create trigger memory_views_count_ins
  after insert on public.memory_views
  for each row execute function public.memory_view_count_sync();

alter table public.memory_views enable row level security;

revoke all on public.memory_views from public, anon, authenticated;
grant select, insert on public.memory_views to service_role;