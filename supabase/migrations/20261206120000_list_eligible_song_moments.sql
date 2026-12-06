-- Discovery visibility: read-only eligible song moments (candidates per song).
-- Creates:
--   1. public.margo_stable_hash32(text) — IMMUTABLE, FNV-1a 32-bit (parity with lib/shorts-shelf-rotation.ts stableHash32)
--   2. public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) — STABLE, SECURITY INVOKER
--   3. Index IF NOT EXISTS: public.songs_status_created_id_idx on public.songs (status, created_at desc, id desc)
-- Skips (already present in repo migrations):
--   - lyric_line_vibes(line_id) via PRIMARY KEY (line_id, vibe)
--   - lyric_lines(song_id, line_index) via UNIQUE (song_id, line_index)
-- Privacy (intentional): SECURITY INVOKER + inner join profiles — signed-out callers (anon) only
--   discover songs whose owner profile is readable (is_private = false, not deactivated). Private-artist
--   owners are excluded from anonymous discovery; this is not changed here (no SECURITY DEFINER).
-- No tables. No data changes.

create or replace function public.margo_stable_hash32(input text)
returns bigint
language plpgsql
immutable
strict
as $$
declare
  h bigint := 2166136261;
  i integer;
  c integer;
  len integer;
begin
  len := length(input);
  for i in 1..len loop
    c := ascii(substr(input, i, 1));
    h := (h # c) & 4294967295;
    h := (h * 16777619) & 4294967295;
  end loop;
  return h;
end;
$$;

comment on function public.margo_stable_hash32(text) is
  'FNV-1a 32-bit hash (UTF-8 ASCII substr / UTF-16 BMP parity with TS stableHash32).';

create or replace function public.list_eligible_song_moments(
  after_created_at timestamptz default null,
  after_id uuid default null,
  page_size int default 50,
  only_shorts boolean default false,
  utc_day date default ((now() at time zone 'utc')::date)
)
returns table (
  song_id uuid,
  owner_profile_id uuid,
  created_at timestamptz,
  candidate_line_indices integer[]
)
language plpgsql
stable
security invoker
set search_path = public
as $$
begin
  if (after_created_at is null) <> (after_id is null) then
    raise exception 'list_eligible_song_moments: after_created_at and after_id must both be null or both set';
  end if;

  return query
  with eligible as (
    select
      s.id as sid,
      s.owner_profile_id as opid,
      s.created_at as cat,
      (
        select d.line_indices
        from (
          select array_agg(distinct_line order by distinct_line) as line_indices
          from (
            select distinct ll.line_index as distinct_line
            from public.lyric_lines ll
            inner join public.lyric_line_vibes lv on lv.line_id = ll.id
            where ll.song_id = s.id
          ) distinct_vibed
        ) as d
        where cardinality(d.line_indices) > 0
      ) as line_indices
    from public.songs s
    inner join public.profiles p on p.id = s.owner_profile_id
    where s.status = 'live'
      and s.deleted_at is null
      and coalesce(trim(s.audio_url), '') <> ''
      and p.artist_status = 'active'
      and (not only_shorts or s.shorts_enabled is distinct from false)
      and exists (
        select 1
        from public.lyric_lines ll2
        inner join public.lyric_line_vibes lv2 on lv2.line_id = ll2.id
        where ll2.song_id = s.id
      )
      and (
        after_created_at is null
        or (s.created_at, s.id) < (after_created_at, after_id)
      )
    order by s.created_at desc, s.id desc
    limit greatest(1, least(page_size, 200))
  ),
  picked as (
    select
      e.sid,
      e.opid,
      e.cat,
      e.line_indices,
      cardinality(e.line_indices) as n,
      (public.margo_stable_hash32(e.sid::text || ':' || utc_day::text) % cardinality(e.line_indices))::int as start_i
    from eligible e
    where e.line_indices is not null
  )
  select
    p.sid,
    p.opid,
    p.cat,
    (
      select coalesce(array_agg(slot.line_idx order by slot.ord), array[]::integer[])
      from (
        select
          p.line_indices[1 + ((p.start_i + g.k) % p.n)] as line_idx,
          g.k as ord
        from generate_series(0, least(3, p.n) - 1) as g(k)
      ) as slot
    ) as candidate_line_indices
  from picked p;
end;
$$;

comment on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) is
  'Keyset page of live songs with 1–3 unique vibed line candidates (UTC-day rotation on distinct lines). RLS applies.';

revoke all on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) from public;
grant execute on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) to anon, authenticated;

create index if not exists songs_status_created_id_idx
  on public.songs (status, created_at desc, id desc);