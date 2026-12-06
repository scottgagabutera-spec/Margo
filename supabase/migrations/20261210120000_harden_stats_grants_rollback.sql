-- NOT APPLIED — rollback reference for 20261210120000_harden_stats_grants_and_internal_functions.sql
-- Restores pre-hardening grants captured before apply (2026-12-06).

begin;

grant insert, update, delete, truncate, references, trigger on table public.post_stats to anon, authenticated;
grant insert, update, delete, truncate, references, trigger on table public.song_stats to anon, authenticated;

grant execute on function public.on_post_resonate_change() to public, anon, authenticated;
grant execute on function public.on_song_resonate_change() to public, anon, authenticated;
grant execute on function public.on_song_resonate_changed() to public, anon, authenticated;

grant execute on function public.recompute_post_echo_count(uuid) to public, anon, authenticated;

commit;