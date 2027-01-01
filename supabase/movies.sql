-- Each user's movies, one row per user, apart from their shows. Run in Supabase: SQL Editor > New query >
-- paste > Run. Safe to run again. The Movies tab also needs the `movies` function and a TMDB_API_KEY secret.
create table if not exists public.movie_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.movie_state enable row level security;
revoke all on public.movie_state from anon, authenticated;
grant select, insert, update on public.movie_state to authenticated;
drop policy if exists "Users read own movies" on public.movie_state;
create policy "Users read own movies" on public.movie_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own movies" on public.movie_state;
create policy "Users insert own movies" on public.movie_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users update own movies" on public.movie_state;
create policy "Users update own movies" on public.movie_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
