-- Private-account feed post visibility (posts, post_lines, post_stats).
-- Mirrors stories audience rules: public profiles → any viewer for active posts;
-- private profiles → author or accepted followers. Owners always see own rows.
-- Does not change sent-moment participant policy or post_resonates RLS.

create or replace function public.can_view_feed_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.posts po
    left join public.profiles pr on pr.id = po.author_profile_id
    where po.id = p_post_id
      and (
        po.author_profile_id = auth.uid()
        or (
          po.status = 'active'
          and (
            po.author_profile_id is null
            or coalesce(pr.is_private, false) = false
            or (
              auth.uid() is not null
              and exists (
                select 1
                from public.follows f
                where f.follower_id = auth.uid()
                  and f.followee_id = po.author_profile_id
                  and f.status = 'accepted'
              )
            )
          )
        )
      )
  );
$$;

revoke all on function public.can_view_feed_post(uuid) from public;
grant execute on function public.can_view_feed_post(uuid) to anon;
grant execute on function public.can_view_feed_post(uuid) to authenticated;

comment on function public.can_view_feed_post(uuid) is
  'Feed/profile visibility: owner always; else active posts on public profiles for any viewer, private profiles for accepted followers only.';

-- posts: replace active-only policy (production had owner OR active in one policy)
drop policy if exists "public reads active posts" on public.posts;
create policy "audience reads posts" on public.posts
  for select
  using (public.can_view_feed_post(id));

-- post_lines: align with post visibility + DM sent moments (unchanged path)
drop policy if exists "read lines of visible posts" on public.post_lines;
create policy "read lines of visible posts" on public.post_lines
  for select using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          public.can_view_feed_post(p.id)
          or (p.status = 'sent' and public.can_read_sent_moment(p.id))
        )
    )
  );

-- post_stats: stop leaking counts for posts the viewer cannot read
drop policy if exists "public reads post_stats" on public.post_stats;
create policy "read stats of visible posts" on public.post_stats
  for select
  using (
    public.can_view_feed_post(post_id)
    or exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.status = 'sent'
        and public.can_read_sent_moment(p.id)
    )
  );