-- Stage 2 hardening: stats tables SELECT-only for client roles; revoke orphan/internal RPC EXECUTE.
-- Does not change function bodies or active resonate triggers.

begin;

revoke insert, update, delete, truncate, references, trigger on table public.post_stats from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.song_stats from anon, authenticated;
grant select on table public.post_stats to anon, authenticated;
grant select on table public.song_stats to anon, authenticated;

revoke all on function public.on_post_resonate_change() from public, anon, authenticated;
revoke all on function public.on_song_resonate_change() from public, anon, authenticated;
revoke all on function public.on_song_resonate_changed() from public, anon, authenticated;

revoke all on function public.recompute_post_echo_count(uuid) from public, anon, authenticated;
grant execute on function public.recompute_post_echo_count(uuid) to service_role;

commit;