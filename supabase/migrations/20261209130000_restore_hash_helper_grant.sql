-- Restore caller EXECUTE on margo_stable_hash32 for anon/authenticated.
-- SECURITY INVOKER RPCs run as the caller; every helper they call must be EXECUTE-able
-- by anon/authenticated (list_eligible_song_moments, list_discover_artists). Revoking this
-- helper in 20261209120000 broke Discover Moments, Artists, and feed Shorts for visitors.

begin;

comment on function public.margo_stable_hash32(text) is
  'FNV-1a 32-bit hash. EXECUTE granted to anon/authenticated because SECURITY INVOKER RPCs call it as the caller.';

grant execute on function public.margo_stable_hash32(text) to anon, authenticated, service_role;

commit;