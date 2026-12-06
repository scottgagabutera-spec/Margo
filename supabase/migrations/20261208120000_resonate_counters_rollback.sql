-- NOT APPLIED — rollback reference only.
-- Restores COUNT(*) resonate triggers as they existed before 20261208120000_resonate_counters_and_list_discover_resonance.sql
-- Apply manually only if reverting counter logic; does not remove list_discover_resonance_posts.

-- DROP TRIGGER IF EXISTS post_resonate_insert ON public.post_resonates;
-- DROP TRIGGER IF EXISTS post_resonate_delete ON public.post_resonates;
-- DROP TRIGGER IF EXISTS song_resonate_insert ON public.song_resonates;
-- DROP TRIGGER IF EXISTS song_resonate_delete ON public.song_resonates;
-- DROP TRIGGER IF EXISTS song_resonate_changed ON public.song_resonates;

create or replace function public.on_post_resonate_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.post_stats (post_id, resonate_count)
  values (coalesce(new.post_id, old.post_id), 0)
  on conflict (post_id) do nothing;

  update public.post_stats
  set resonate_count = (select count(*) from public.post_resonates where post_id = coalesce(new.post_id, old.post_id)),
      updated_at = now()
  where post_id = coalesce(new.post_id, old.post_id);
  return null;
end;
$$;

create or replace function public.on_song_resonate_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.song_stats (song_id, resonate_count)
  values (coalesce(new.song_id, old.song_id), 0)
  on conflict (song_id) do nothing;

  update public.song_stats
  set resonate_count = (select count(*) from public.song_resonates where song_id = coalesce(new.song_id, old.song_id)),
      updated_at = now()
  where song_id = coalesce(new.song_id, old.song_id);
  return null;
end;
$$;

create or replace function public.on_song_resonate_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_song_id uuid;
begin
  target_song_id := coalesce(new.song_id, old.song_id);

  insert into public.song_stats (song_id, resonate_count)
  values (
    target_song_id,
    (select count(*) from public.song_resonates where song_id = target_song_id)
  )
  on conflict (song_id) do update
    set resonate_count = (select count(*) from public.song_resonates where song_id = target_song_id),
        updated_at = now();

  return coalesce(new, old);
end;
$$;

-- RECONSTRUCTED (not verbatim pg_get_triggerdef — triggers dropped in production):
-- post_resonate_insert / post_resonate_delete — evidence: Step 0 live DB audit (Dec 2026) and
--   docs/Margo music supabase migration plan.md (post_resonate_insert + post_resonate_delete on
--   public.post_resonates, FOR EACH ROW, calling on_post_resonate_change).
-- create trigger post_resonate_insert after insert on public.post_resonates
--   for each row execute function public.on_post_resonate_change();
-- create trigger post_resonate_delete after delete on public.post_resonates
--   for each row execute function public.on_post_resonate_change();

-- VERBATIM from supabase/migrations/20260731_songs_and_engagement_schema.sql (song insert/delete):
-- create trigger song_resonate_insert after insert on public.song_resonates
--   for each row execute function public.on_song_resonate_change();
-- create trigger song_resonate_delete after delete on public.song_resonates
--   for each row execute function public.on_song_resonate_change();

-- RECONSTRUCTED: song_resonate_changed — evidence: Step 0 live DB (duplicate AFTER INSERT OR DELETE
--   trigger on song_resonates calling on_song_resonate_changed).
-- create trigger song_resonate_changed after insert or delete on public.song_resonates
--   for each row execute function public.on_song_resonate_changed();