-- Resonate counters: increment/decrement (no COUNT(*) on write path).
-- list_discover_resonance_posts RPC for Discover Resonance ranking (SECURITY INVOKER).

begin;

lock table public.post_resonates in share row exclusive mode;
lock table public.song_resonates in share row exclusive mode;

-- ── Drop legacy triggers ─────────────────────────────────────────────
drop trigger if exists post_resonate_insert on public.post_resonates;
drop trigger if exists post_resonate_delete on public.post_resonates;
drop trigger if exists song_resonate_insert on public.song_resonates;
drop trigger if exists song_resonate_delete on public.song_resonates;
drop trigger if exists song_resonate_changed on public.song_resonates;

-- ── Post resonates (+1 insert, -1 delete; delete never upserts stats) ─
create or replace function public.on_post_resonate_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.post_stats (post_id, views, resonate_count, echo_count, replay_count)
  values (new.post_id, 0, 0, 0, 0)
  on conflict (post_id) do nothing;

  update public.post_stats
  set resonate_count = resonate_count + 1,
      updated_at = now()
  where post_id = new.post_id;

  return null;
end;
$$;

create or replace function public.on_post_resonate_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.post_stats
  set resonate_count = greatest(0, resonate_count - 1),
      updated_at = now()
  where post_id = old.post_id;

  return null;
end;
$$;

create trigger post_resonate_insert
  after insert on public.post_resonates
  for each row execute function public.on_post_resonate_insert();

create trigger post_resonate_delete
  after delete on public.post_resonates
  for each row execute function public.on_post_resonate_delete();

-- ── Song resonates (merge upsert-on-insert from on_song_resonate_changed) ─
create or replace function public.on_song_resonate_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.song_stats (song_id, plays, resonate_count, lyric_uses)
  values (new.song_id, 0, 0, 0)
  on conflict (song_id) do nothing;

  update public.song_stats
  set resonate_count = resonate_count + 1,
      updated_at = now()
  where song_id = new.song_id;

  return null;
end;
$$;

create or replace function public.on_song_resonate_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.song_stats
  set resonate_count = greatest(0, resonate_count - 1),
      updated_at = now()
  where song_id = old.song_id;

  return null;
end;
$$;

create trigger song_resonate_insert
  after insert on public.song_resonates
  for each row execute function public.on_song_resonate_insert();

create trigger song_resonate_delete
  after delete on public.song_resonates
  for each row execute function public.on_song_resonate_delete();

-- ── Service-role recount safety valve ────────────────────────────────
create or replace function public.recount_resonate_counters()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.post_stats ps
  set resonate_count = coalesce(r.c, 0),
      updated_at = now()
  from (
    select post_id, count(*)::int as c
    from public.post_resonates
    group by post_id
  ) r
  where ps.post_id = r.post_id;

  update public.post_stats ps
  set resonate_count = 0,
      updated_at = now()
  where not exists (
    select 1 from public.post_resonates pr where pr.post_id = ps.post_id
  )
  and ps.resonate_count <> 0;

  update public.song_stats ss
  set resonate_count = coalesce(r.c, 0),
      updated_at = now()
  from (
    select song_id, count(*)::int as c
    from public.song_resonates
    group by song_id
  ) r
  where ss.song_id = r.song_id;

  update public.song_stats ss
  set resonate_count = 0,
      updated_at = now()
  where not exists (
    select 1 from public.song_resonates sr where sr.song_id = ss.song_id
  )
  and ss.resonate_count <> 0;
end;
$$;

revoke all on function public.recount_resonate_counters() from public;
grant execute on function public.recount_resonate_counters() to service_role;

-- ── Backfill from source tables ─────────────────────────────────────
update public.post_stats ps
set resonate_count = r.c,
    updated_at = now()
from (
  select post_id, count(*)::int as c
  from public.post_resonates
  group by post_id
) r
where ps.post_id = r.post_id;

insert into public.post_stats (post_id, views, resonate_count, echo_count, replay_count)
select r.post_id, 0, r.c, 0, 0
from (
  select post_id, count(*)::int as c
  from public.post_resonates
  group by post_id
) r
where not exists (select 1 from public.post_stats ps where ps.post_id = r.post_id);

update public.post_stats ps
set resonate_count = 0,
    updated_at = now()
where ps.resonate_count <> 0
  and not exists (select 1 from public.post_resonates pr where pr.post_id = ps.post_id);

update public.song_stats ss
set resonate_count = r.c,
    updated_at = now()
from (
  select song_id, count(*)::int as c
  from public.song_resonates
  group by song_id
) r
where ss.song_id = r.song_id;

insert into public.song_stats (song_id, plays, resonate_count, lyric_uses)
select r.song_id, 0, r.c, 0
from (
  select song_id, count(*)::int as c
  from public.song_resonates
  group by song_id
) r
where not exists (select 1 from public.song_stats ss where ss.song_id = r.song_id);

update public.song_stats ss
set resonate_count = 0,
    updated_at = now()
where ss.resonate_count <> 0
  and not exists (select 1 from public.song_resonates sr where sr.song_id = ss.song_id);

do $$
declare
  bad_posts int;
  bad_songs int;
begin
  select count(*) into bad_posts
  from public.post_stats ps
  left join (
    select post_id, count(*)::int as c from public.post_resonates group by post_id
  ) r on r.post_id = ps.post_id
  where ps.resonate_count is distinct from coalesce(r.c, 0);

  select count(*) into bad_songs
  from public.song_stats ss
  left join (
    select song_id, count(*)::int as c from public.song_resonates group by song_id
  ) r on r.song_id = ss.song_id
  where ss.resonate_count is distinct from coalesce(r.c, 0);

  if bad_posts > 0 or bad_songs > 0 then
    raise exception 'resonate backfill mismatch: post_stats=% song_stats=%', bad_posts, bad_songs;
  end if;
end;
$$;

-- ── Indexes (non-concurrent; use CONCURRENTLY in a follow-up at scale) ─
create index if not exists post_resonates_actor_id_idx
  on public.post_resonates (actor_id);

create index if not exists posts_discover_resonance_idx
  on public.posts (created_at desc, id desc)
  where parent_post_id is null
    and content_removed_at is null
    and status not in ('hidden', 'private', 'sent')
    and song_id is not null
    and text is not null;

create index if not exists posts_discover_resonance_rank_idx
  on public.posts (created_at desc, id desc)
  include (author_profile_id, emotion, song_id)
  where parent_post_id is null
    and content_removed_at is null
    and status not in ('hidden', 'private', 'sent')
    and song_id is not null
    and text is not null;

-- ── Discover Resonance RPC ─────────────────────────────────────────
create or replace function public.list_discover_resonance_posts(
  p_sort text default 'default',
  p_vibe text default null,
  p_page_size int default 24,
  p_as_of timestamptz default now(),
  p_after_tier smallint default null,
  p_after_resonate_count int default null,
  p_after_created_at timestamptz default null,
  p_after_id uuid default null
)
returns table (
  post_id uuid,
  text text,
  emotion text,
  status text,
  song_id uuid,
  song_title text,
  artist_name text,
  artwork_url text,
  snippet_start_sec numeric,
  snippet_end_sec numeric,
  author_profile_id uuid,
  legacy_author_label text,
  username text,
  display_name text,
  avatar_url text,
  resonate_count integer,
  echo_count integer,
  replay_count integer,
  created_at timestamptz,
  window_tier smallint,
  snapshot_as_of timestamptz,
  linked_audio_url text,
  linked_artwork_url text,
  linked_is_ai_generated boolean
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_sort text := lower(trim(coalesce(p_sort, 'default')));
  v_limit int := greatest(1, least(coalesce(p_page_size, 24), 100));
  v_vibe text := nullif(upper(trim(coalesce(p_vibe, ''))), '');
  v_window_start timestamptz := p_as_of - interval '14 days';
begin
  if v_sort not in ('default', 'top', 'newest') then
    raise exception 'list_discover_resonance_posts: invalid sort %', p_sort;
  end if;

  if v_sort = 'newest' then
    if (p_after_created_at is null) <> (p_after_id is null) then
      raise exception 'list_discover_resonance_posts: newest cursor requires created_at and id together';
    end if;
  elsif p_after_id is not null then
    if p_after_resonate_count is null or p_after_created_at is null then
      raise exception 'list_discover_resonance_posts: rank cursor incomplete';
    end if;
    if v_sort = 'default' and p_after_tier is null then
      raise exception 'list_discover_resonance_posts: default cursor missing tier';
    end if;
  end if;

  return query
  with base as (
    select
      p.id as pid,
      p.text as ptext,
      p.emotion as pemotion,
      p.status as pstatus,
      p.song_id as psong_id,
      p.song_title as psong_title,
      p.artist_name as partist_name,
      p.artwork_url as partwork_url,
      p.snippet_start_sec as psnippet_start,
      p.snippet_end_sec as psnippet_end,
      p.author_profile_id as pauthor_id,
      p.legacy_author_label as plegacy_label,
      p.created_at as pcreated_at,
      pr.username as puname,
      pr.display_name as pdname,
      pr.avatar_url as pavurl,
      coalesce(ps.resonate_count, 0)::int as rcount,
      coalesce(ps.echo_count, 0)::int as ecount,
      coalesce(ps.replay_count, 0)::int as rplaycount,
      case
        when p.created_at >= v_window_start and p.created_at <= p_as_of then 0::smallint
        else 1::smallint
      end as wtier,
      s.audio_url as laudio,
      s.artwork_url as lartwork,
      coalesce(s.is_ai_generated, false) as lai
    from public.posts p
    inner join public.profiles pr on pr.id = p.author_profile_id
    left join public.post_stats ps on ps.post_id = p.id
    left join public.songs s on s.id = p.song_id
    where p.parent_post_id is null
      and p.content_removed_at is null
      and p.status not in ('hidden', 'private', 'sent')
      and p.song_id is not null
      and p.text is not null
      and trim(p.text) <> ''
      and pr.is_private = false
      and pr.deactivated_at is null
      and (v_vibe is null or v_vibe = 'ALL' or upper(trim(coalesce(p.emotion, ''))) = v_vibe)
  ),
  picked as (
    select b.*
    from base b
    where
      case v_sort
        when 'newest' then
          p_after_id is null
          or (b.pcreated_at, b.pid) < (p_after_created_at, p_after_id)
        when 'top' then
          p_after_id is null
          or (b.rcount, b.pcreated_at, b.pid) < (p_after_resonate_count, p_after_created_at, p_after_id)
        else
          p_after_id is null
          or b.wtier > p_after_tier
          or (
            b.wtier = p_after_tier
            and (b.rcount, b.pcreated_at, b.pid) < (p_after_resonate_count, p_after_created_at, p_after_id)
          )
      end
    order by
      case when v_sort = 'default' then b.wtier end asc nulls last,
      case when v_sort in ('default', 'top') then b.rcount end desc nulls last,
      case when v_sort in ('default', 'top', 'newest') then b.pcreated_at end desc nulls last,
      case when v_sort in ('default', 'top', 'newest') then b.pid end desc nulls last
    limit v_limit
  )
  select
    pk.pid,
    pk.ptext,
    pk.pemotion,
    pk.pstatus,
    pk.psong_id,
    pk.psong_title,
    pk.partist_name,
    pk.partwork_url,
    pk.psnippet_start,
    pk.psnippet_end,
    pk.pauthor_id,
    pk.plegacy_label,
    pk.puname,
    pk.pdname,
    pk.pavurl,
    pk.rcount,
    pk.ecount,
    pk.rplaycount,
    pk.pcreated_at,
    pk.wtier,
    p_as_of,
    pk.laudio,
    pk.lartwork,
    pk.lai
  from picked pk;
end;
$$;

comment on function public.list_discover_resonance_posts(
  text, text, int, timestamptz, smallint, int, timestamptz, uuid
) is
  'Keyset page of Discover Resonance posts. All-time rank; snapshot as_of fixed across pages. SECURITY INVOKER.';

revoke all on function public.list_discover_resonance_posts(
  text, text, int, timestamptz, smallint, int, timestamptz, uuid
) from public;
grant execute on function public.list_discover_resonance_posts(
  text, text, int, timestamptz, smallint, int, timestamptz, uuid
) to anon, authenticated;

commit;