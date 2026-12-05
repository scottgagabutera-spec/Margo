-- Reverts 20261205103100 then 20261205103000 (run manually if needed; not auto-applied).

-- Undo profile_reports + follow search migration
drop function if exists public.list_profile_follows(text, text, integer, integer, text);
drop function if exists public.list_profile_follows(text, text, integer, integer);
-- Restore prior 4-arg body: run statements in supabase/rollbacks/20261205_pre_change_definitions.sql

drop table if exists public.profile_reports;
drop index if exists public.profiles_username_lower_idx;
drop index if exists public.profiles_display_name_lower_idx;

-- Undo unread RPC migration
drop function if exists public.unread_messages_count();
drop index if exists public.messages_unread_recipient_idx;