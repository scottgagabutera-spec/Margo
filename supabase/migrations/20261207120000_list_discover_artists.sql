-- Discover artists at scale: artist_verified_at, list_discover_artists RPC, indexes.
-- Replaces on_artist_application_approved (adds artist_verified_at, preserves existing behavior).

alter table public.profiles
  add column if not exists artist_verified_at timestamptz;

comment on column public.profiles.artist_verified_at is
  'First successful artist approval; never cleared or moved by later reviews or moderation.';

-- Backfill counts (logged via raise notice for operators).
do $$
declare
  n_from_app integer;
  n_from_created integer;
begin
  with src as (
    select
      p.id,
      (
        select min(a.reviewed_at)
        from public.artist_applications a
        where a.profile_id = p.id
          and a.status = 'approved'
          and a.reviewed_at is not null
      ) as app_reviewed,
      p.created_at
    from public.profiles p
    where p.is_artist = true
      and p.artist_verified_at is null
  ),
  upd as (
    update public.profiles p
    set artist_verified_at = coalesce(s.app_reviewed, s.created_at)
    from src s
    where p.id = s.id
    returning
      (s.app_reviewed is not null) as from_app
  )
  select
    count(*) filter (where from_app),
    count(*) filter (where not from_app)
  into n_from_app, n_from_created
  from upd;

  raise notice 'artist_verified_at backfill: from approved application reviewed_at = %, from profiles.created_at = %',
    coalesce(n_from_app, 0), coalesce(n_from_created, 0);
end;
$$;

create or replace function public.on_artist_application_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved' and (old.status is distinct from 'approved') then
    update public.profiles
    set
      is_artist = true,
      display_name = coalesce(nullif(trim(new.display_artist_name), ''), display_name),
      artist_verified_at = coalesce(artist_verified_at, now())
    where id = new.profile_id;

    new.reviewed_at = now();
  end if;
  return new;
end;
$$;

create or replace function public.list_discover_artists(
  p_sort text default 'default',
  p_page_size int default 24,
  p_excluded_usernames text[] default '{}'::text[],
  p_utc_day date default ((now() at time zone 'utc')::date),
  p_as_of timestamptz default now(),
  p_after_tier smallint default null,
  p_after_verified_at timestamptz default null,
  p_after_hash bigint default null,
  p_after_az_key text default null,
  p_after_id uuid default null
)
returns table (
  profile_id uuid,
  username text,
  display_name text,
  avatar_url text,
  artist_status text,
  artist_verified_at timestamptz,
  live_song_count integer,
  window_tier smallint,
  day_hash bigint,
  az_sort_key text,
  snapshot_utc_day date,
  snapshot_as_of timestamptz
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_sort text := lower(trim(coalesce(p_sort, 'default')));
  v_limit int := greatest(1, least(coalesce(p_page_size, 24), 100));
  v_window_start timestamptz := p_as_of - interval '14 days';
begin
  if v_sort not in ('default', 'az', 'newest') then
    raise exception 'list_discover_artists: invalid sort %', p_sort;
  end if;

  if v_sort = 'az' then
  if (p_after_az_key is null) <> (p_after_id is null) then
    raise exception 'list_discover_artists: az cursor requires after_az_key and after_id together';
  end if;
  elsif v_sort = 'newest' then
    if (p_after_verified_at is null) <> (p_after_id is null) then
      raise exception 'list_discover_artists: newest cursor requires after_verified_at and after_id together';
    end if;
  else
    if p_after_id is not null and (
      p_after_tier is null
      or (p_after_tier = 0 and p_after_verified_at is null)
      or (p_after_tier = 1 and p_after_hash is null)
    ) then
      raise exception 'list_discover_artists: default cursor incomplete';
    end if;
  end if;

  return query
  with base as (
    select
      p.id as pid,
      p.username as uname,
      p.display_name as dname,
      p.avatar_url as avurl,
      p.artist_status as astatus,
      p.artist_verified_at as verified_at,
      lower(coalesce(nullif(trim(p.display_name), ''), p.username)) as az_key,
      case
        when p.artist_verified_at is not null
          and p.artist_verified_at >= v_window_start
          and p.artist_verified_at <= p_as_of
        then 0::smallint
        else 1::smallint
      end as wtier,
      public.margo_stable_hash32(p.id::text || ':' || p_utc_day::text) as dhash,
      (
        select count(*)::integer
        from public.songs s
        where s.owner_profile_id = p.id
          and s.status = 'live'
          and s.deleted_at is null
      ) as scount
    from public.profiles p
    where p.is_artist = true
      and coalesce(p.is_admin, false) = false
      and p.deactivated_at is null
      and p.artist_status in ('active', 'warned')
      and p.is_private = false
      and p.username is not null
      and not (lower(p.username) = any (coalesce(p_excluded_usernames, '{}'::text[])))
  ),
  picked as (
    select b.*
    from base b
    where
      case v_sort
        when 'az' then
          p_after_id is null
          or (b.az_key, b.pid) > (p_after_az_key, p_after_id)
        when 'newest' then
          p_after_id is null
          or (b.verified_at, b.pid) < (p_after_verified_at, p_after_id)
        else
          p_after_id is null
          or b.wtier > p_after_tier
          or (
            b.wtier = p_after_tier
            and p_after_tier = 0
            and (
              b.verified_at < p_after_verified_at
              or (b.verified_at = p_after_verified_at and b.pid < p_after_id)
            )
          )
          or (
            b.wtier = p_after_tier
            and p_after_tier = 1
            and (b.dhash, b.pid) > (p_after_hash, p_after_id)
          )
      end
    order by
      case when v_sort = 'default' then b.wtier end asc nulls last,
      case when v_sort = 'default' and b.wtier = 0 then b.verified_at end desc nulls last,
      case when v_sort = 'default' and b.wtier = 0 then b.pid end desc nulls last,
      case when v_sort = 'default' and b.wtier = 1 then b.dhash end asc nulls last,
      case when v_sort = 'default' and b.wtier = 1 then b.pid end asc nulls last,
      case when v_sort = 'az' then b.az_key end asc nulls last,
      case when v_sort = 'az' then b.pid end asc nulls last,
      case when v_sort = 'newest' then b.verified_at end desc nulls last,
      case when v_sort = 'newest' then b.pid end desc nulls last
    limit v_limit
  )
  select
    pk.pid,
    pk.uname,
    pk.dname,
    pk.avurl,
    pk.astatus,
    pk.verified_at,
    pk.scount,
    pk.wtier,
    pk.dhash,
    pk.az_key,
    p_utc_day,
    p_as_of
  from picked pk;
end;
$$;

comment on function public.list_discover_artists(
  text, int, text[], date, timestamptz, smallint, timestamptz, bigint, text, uuid
) is
  'Keyset page of public discover artists. Snapshot utc_day/as_of fixed across pages. SECURITY INVOKER.';

revoke all on function public.list_discover_artists(
  text, int, text[], date, timestamptz, smallint, timestamptz, bigint, text, uuid
) from public;
grant execute on function public.list_discover_artists(
  text, int, text[], date, timestamptz, smallint, timestamptz, bigint, text, uuid
) to anon, authenticated;

create index if not exists songs_live_owner_profile_id_idx
  on public.songs (owner_profile_id)
  where status = 'live' and deleted_at is null;

create index if not exists profiles_discover_artists_az_idx
  on public.profiles (
    lower(coalesce(nullif(trim(display_name), ''), username)),
    id
  )
  where is_artist = true
    and coalesce(is_admin, false) = false
    and deactivated_at is null
    and artist_status in ('active', 'warned')
    and is_private = false;

create index if not exists profiles_discover_artists_newest_idx
  on public.profiles (artist_verified_at desc, id desc)
  where is_artist = true
    and coalesce(is_admin, false) = false
    and deactivated_at is null
    and artist_status in ('active', 'warned')
    and is_private = false;