-- Founding Creator flag (manual in Supabase; no self-serve).

alter table public.profiles
  add column if not exists is_founding_creator boolean not null default false;

alter table public.profiles
  add column if not exists founding_creator_since timestamptz null;

comment on column public.profiles.is_founding_creator is
  'Manual founder badge; set in dashboard, not self-serve.';

comment on column public.profiles.founding_creator_since is
  'When the profile was marked a Founding Creator (manual).';