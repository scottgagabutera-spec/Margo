-- Keep memories.lyric_back_count in sync with memory_lyric_backs (insert/delete).

create or replace function public.sync_memory_lyric_back_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.memories
    set lyric_back_count = lyric_back_count + 1
    where id = new.memory_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.memories
    set lyric_back_count = greatest(lyric_back_count - 1, 0)
    where id = old.memory_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists memory_lyric_backs_sync_count_ins on public.memory_lyric_backs;
create trigger memory_lyric_backs_sync_count_ins
  after insert on public.memory_lyric_backs
  for each row
  execute function public.sync_memory_lyric_back_count();

drop trigger if exists memory_lyric_backs_sync_count_del on public.memory_lyric_backs;
create trigger memory_lyric_backs_sync_count_del
  after delete on public.memory_lyric_backs
  for each row
  execute function public.sync_memory_lyric_back_count();

update public.memories m
set lyric_back_count = coalesce(
  (
    select count(*)::int
    from public.memory_lyric_backs b
    where b.memory_id = m.id
  ),
  0
);