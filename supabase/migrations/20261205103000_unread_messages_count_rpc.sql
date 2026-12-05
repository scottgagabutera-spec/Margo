-- Unread DM badge count (auth.uid() only; no user-supplied id).

create index if not exists messages_unread_recipient_idx
  on public.messages (recipient_id)
  where read_at is null;

create or replace function public.unread_messages_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.messages m
  where m.recipient_id = auth.uid()
    and m.read_at is null;
$$;

revoke all on function public.unread_messages_count() from public;
grant execute on function public.unread_messages_count() to authenticated;