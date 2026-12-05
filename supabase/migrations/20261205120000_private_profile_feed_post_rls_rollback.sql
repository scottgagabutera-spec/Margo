-- Rollback: restore production RLS as of 2026-12-05 (pre can_view_feed_post).
-- Apply manually on environments that ran 20261205120000_private_profile_feed_post_rls.sql.

drop policy if exists "audience reads posts" on public.posts;
create policy "public reads active posts" on public.posts
  for select
  using ((status = 'active'::text) or (author_profile_id = auth.uid()));

drop policy if exists "read lines of visible posts" on public.post_lines;
create policy "read lines of visible posts" on public.post_lines
  for select using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          p.status = 'active'
          or p.author_profile_id = auth.uid()
          or (p.status = 'sent' and public.can_read_sent_moment(p.id))
        )
    )
  );

drop policy if exists "read stats of visible posts" on public.post_stats;
create policy "public reads post_stats" on public.post_stats
  for select
  using (true);

drop function if exists public.can_view_feed_post(uuid);