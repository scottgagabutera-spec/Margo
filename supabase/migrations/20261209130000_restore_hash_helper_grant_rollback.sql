-- NOT APPLIED — rollback for 20261209130000_restore_hash_helper_grant.sql

revoke all on function public.margo_stable_hash32(text) from public, anon, authenticated;
grant execute on function public.margo_stable_hash32(text) to service_role;