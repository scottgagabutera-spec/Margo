-- Codify production engagement helpers (matches live; no behavior change).

create or replace function public.increment_post_view(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.post_stats (post_id, views)
  values (p_post_id, 1)
  on conflict (post_id) do update
    set views = post_stats.views + 1,
        updated_at = now();
end;
$$;

revoke all on function public.increment_post_view(uuid) from public;
grant execute on function public.increment_post_view(uuid) to anon, authenticated, service_role;

create or replace function public.on_post_song_link_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.song_id is not null then
    update public.song_stats
    set lyric_uses = (
          select count(*)
          from public.posts
          where song_id = new.song_id
            and status = 'active'
        ),
        updated_at = now()
    where song_id = new.song_id;
  end if;
  return null;
end;
$$;

drop trigger if exists post_song_link_insert on public.posts;
create trigger post_song_link_insert
  after insert on public.posts
  for each row
  execute function public.on_post_song_link_change();