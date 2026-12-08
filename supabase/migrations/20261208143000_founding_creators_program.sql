-- Founding Creators private program (public badge remains on profiles.is_founding_creator).

create table public.founding_creators (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'sealed', 'lapsed', 'ended')),
  joined_at timestamptz not null default now(),
  term_weeks int not null default 26,
  required_weeks int not null default 20,
  source text,
  notes text,
  free_paid_services boolean not null default true
);

comment on table public.founding_creators is
  'Private founder program enrollment; profiles.is_founding_creator synced from status.';

alter table public.founding_creators enable row level security;

create policy founding_creators_select_own on public.founding_creators
  for select to authenticated
  using (profile_id = auth.uid());

revoke all on public.founding_creators from anon;
grant select on public.founding_creators to authenticated;

create or replace function public.sync_profile_founding_creator_from_program()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles p
  set
    is_founding_creator = (new.status in ('active', 'sealed')),
    founding_creator_since = case
      when new.status in ('active', 'sealed') then new.joined_at
      else p.founding_creator_since
    end
  where p.id = new.profile_id;
  return new;
end;
$$;

create trigger founding_creators_sync_profile
  after insert or update of status, joined_at on public.founding_creators
  for each row
  execute function public.sync_profile_founding_creator_from_program();

-- Monday 00:00 UTC for a timestamptz (ISO week).
create or replace function public.founding_creator_week_monday_utc(p_at timestamptz)
returns date
language sql
immutable
as $$
  select (date_trunc('week', p_at at time zone 'UTC'))::date;
$$;

create or replace function public.founding_creator_qualifying_post_exists(
  p_profile_id uuid,
  p_week_start date,
  p_week_end_exclusive date
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.posts po
    where po.author_profile_id = p_profile_id
      and po.status = 'active'
      and po.parent_post_id is null
      and (po.created_at at time zone 'UTC')::date >= p_week_start
      and (po.created_at at time zone 'UTC')::date < p_week_end_exclusive
  );
$$;

create type public.founding_creator_progress_row as (
  weeks_completed int,
  required_weeks int,
  percent int,
  program_week int,
  term_weeks int,
  posted_this_week boolean,
  last_post_at timestamptz,
  weeks_missed_in_a_row int,
  term_ended boolean
);

create or replace function public.founding_creator_progress(p_profile_id uuid)
returns public.founding_creator_progress_row
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_fc public.founding_creators%rowtype;
  v_join_monday date;
  v_now timestamptz := now();
  v_current_monday date;
  v_weeks_completed int := 0;
  v_program_week int;
  v_w int;
  v_week_start date;
  v_week_end date;
  v_missed int := 0;
  v_missed_streak int := 0;
  v_last_post timestamptz;
  v_posted_this_week boolean;
  v_term_end_exclusive date;
  v_term_ended boolean;
  v_percent int;
begin
  if auth.uid() is distinct from p_profile_id and v_role <> 'service_role' then
    raise exception 'forbidden';
  end if;

  select * into v_fc from public.founding_creators where profile_id = p_profile_id;
  if not found then
    return null;
  end if;

  v_join_monday := public.founding_creator_week_monday_utc(v_fc.joined_at);
  v_current_monday := public.founding_creator_week_monday_utc(v_now);
  v_program_week := greatest(1, ((v_current_monday - v_join_monday) / 7) + 1);
  v_term_end_exclusive := v_join_monday + (v_fc.term_weeks * 7);
  v_term_ended := (v_now at time zone 'UTC')::date >= v_term_end_exclusive;

  select max(po.created_at) into v_last_post
  from public.posts po
  where po.author_profile_id = p_profile_id
    and po.status = 'active'
    and po.parent_post_id is null;

  v_posted_this_week := public.founding_creator_qualifying_post_exists(
    p_profile_id,
    v_current_monday,
    v_current_monday + 7
  );

  -- Completed program weeks only (not the current incomplete week).
  for v_w in 1 .. greatest(0, v_program_week - 1) loop
    v_week_start := v_join_monday + ((v_w - 1) * 7);
    v_week_end := v_week_start + 7;
    if public.founding_creator_qualifying_post_exists(p_profile_id, v_week_start, v_week_end) then
      v_weeks_completed := v_weeks_completed + 1;
    end if;
  end loop;

  -- Missed streak over completed weeks (most recent completed week first).
  for v_w in reverse greatest(1, v_program_week - 1) .. 1 loop
    v_week_start := v_join_monday + ((v_w - 1) * 7);
    v_week_end := v_week_start + 7;
    if public.founding_creator_qualifying_post_exists(p_profile_id, v_week_start, v_week_end) then
      exit;
    end if;
    v_missed_streak := v_missed_streak + 1;
  end loop;

  v_percent := least(
    100,
    greatest(0, round((v_weeks_completed::numeric / greatest(v_fc.required_weeks, 1)) * 100))::int
  );

  return (
    v_weeks_completed,
    v_fc.required_weeks,
    v_percent,
    least(v_program_week, v_fc.term_weeks),
    v_fc.term_weeks,
    v_posted_this_week,
    v_last_post,
    v_missed_streak,
    v_term_ended
  )::public.founding_creator_progress_row;
end;
$$;

revoke all on function public.founding_creator_progress(uuid) from public;
grant execute on function public.founding_creator_progress(uuid) to authenticated, service_role;

create table public.founding_creator_events (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  event_key text not null,
  created_at timestamptz not null default now(),
  primary key (profile_id, event_key)
);

alter table public.founding_creator_events enable row level security;

comment on table public.founding_creator_events is
  'Idempotency keys for founding-creator notification job.';

-- Notifications type
alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'message',
    'resonate',
    'follow',
    'follow_request',
    'warned',
    'frozen',
    'removed',
    'restored',
    'artist_submitted',
    'artist_approved',
    'artist_rejected',
    'lyric_back',
    'memory_reply',
    'memory_lyric_reply',
    'system_welcome',
    'founding_creator'
  ));

create or replace function public.profile_peek_for_username(p_username text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select json_build_object(
        'ok', true,
        'profile', json_build_object(
          'id', p.id,
          'username', p.username,
          'displayName', p.display_name,
          'bio', p.bio,
          'avatarUrl', p.avatar_url,
          'coverUrl', p.cover_url,
          'isPrivate', p.is_private,
          'isArtist', p.is_artist,
          'artistStatus', p.artist_status,
          'followListsPrivate', coalesce(p.follow_lists_private, false),
          'whoCanMessage', p.who_can_message,
          'signatureLyric', p.signature_lyric,
          'signatureSong', p.signature_song,
          'signatureArtist', p.signature_artist,
          'signatureSongId', p.signature_song_id,
          'artistLinks', coalesce(p.artist_links, '{}'::jsonb),
          'isFoundingCreator', p.is_founding_creator,
          'foundingCreatorSince', p.founding_creator_since
        ),
        'followerCount', greatest(0, coalesce(p.followers_count, 0)),
        'followingCount', greatest(0, coalesce(p.following_count, 0)),
        'postsCount', greatest(0, coalesce(p.posts_count, 0)),
        'viewerFollowStatus', (
          select f.status
          from public.follows f
          where f.follower_id = auth.uid()
            and f.followee_id = p.id
          limit 1
        )
      )
      from public.profiles p
      where p.username = nullif(trim(p_username), '')
        and p.deactivated_at is null
      limit 1
    ),
    json_build_object('ok', false, 'error', 'not_found')
  );
$$;

create or replace view public.founding_creators_overview
with (security_invoker = false)
as
select
  pr.username,
  fc.status,
  fc.joined_at,
  fc.term_weeks,
  fc.required_weeks,
  fc.free_paid_services,
  prog.weeks_completed,
  prog.last_post_at,
  prog.weeks_missed_in_a_row,
  (
    fc.free_paid_services
    and (
      fc.status = 'active'
      or (
        fc.status = 'sealed'
        and prog.last_post_at is not null
        and prog.last_post_at >= now() - interval '90 days'
      )
    )
  ) as benefits_active
from public.founding_creators fc
join public.profiles pr on pr.id = fc.profile_id
left join lateral public.founding_creator_progress(fc.profile_id) prog on true;

comment on view public.founding_creators_overview is
  'Operator overview — query with service_role only (no grants to authenticated/anon).';

revoke all on public.founding_creators_overview from public, anon, authenticated;
grant select on public.founding_creators_overview to service_role;