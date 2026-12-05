-- Unread DM count for badges (migration file only — not applied by agent).

create index if not exists messages_unread_recipient_idx
  on public.messages (recipient_id)
  where read_at is null;

create or replace function public.unread_messages_count(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.messages m
  where m.recipient_id = p_user_id
    and m.read_at is null;
$$;

revoke all on function public.unread_messages_count(uuid) from public;
grant execute on function public.unread_messages_count(uuid) to authenticated;