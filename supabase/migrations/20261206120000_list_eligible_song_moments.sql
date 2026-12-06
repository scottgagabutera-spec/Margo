-- Discovery visibility: read-only eligible song moments (one picked line per song).
-- Creates:
--   1. public.margo_stable_hash32(text) IMMUTABLE helper (FNV-1a 32-bit, matches lib/shorts-shelf-rotation.ts)
--   2. public.list_eligible_song_moments(...) STABLE SECURITY INVOKER RPC
--   3. Indexes IF NOT EXISTS: songs_status_created_id_idx, lyric_lines_song_line_idx
-- No tables. No data changes.

-- ── FNV-1a 32-bit (same constants as stableHash32 in TS) ──────────────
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
  'FNV-1a 32-bit hash for UTC-day lyric line picks (parity with client stableHash32).';

-- ── One eligible song per row, deterministic line_index for utc_day ────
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
  line_index integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with eligible as (
    select
      s.id,
      s.owner_profile_id,
      s.created_at,
      (
        select vibed.line_indices[
          1 + (public.margo_stable_hash32(s.id::text || ':' || utc_day::text) % cardinality(vibed.line_indices))::int
        ]
        from (
          select array_agg(ll.line_index order by ll.line_index) as line_indices
          from public.lyric_lines ll
          inner join public.lyric_line_vibes lv on lv.line_id = ll.id
          where ll.song_id = s.id
        ) as vibed
        where cardinality(vibed.line_indices) > 0
      ) as line_index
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
  )
  select eligible.id, eligible.owner_profile_id, eligible.created_at, eligible.line_index
  from eligible
  where eligible.line_index is not null;
$$;

comment on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) is
  'Keyset page of live songs with one vibed lyric line pick per song (UTC day). RLS on songs/profiles applies.';

revoke all on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) from public;
grant execute on function public.list_eligible_song_moments(timestamptz, uuid, int, boolean, date) to anon, authenticated;

create index if not exists songs_status_created_id_idx
  on public.songs (status, created_at desc, id desc);

create index if not exists lyric_lines_song_line_idx
  on public.lyric_lines (song_id, line_index);

create index if not exists lyric_line_vibes_line_id_idx
  on public.lyric_line_vibes (line_id);