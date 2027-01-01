-- Episode notifications. Run in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again; it never deletes data. Run schema.sql first.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per phone or browser. Only the Edge Functions touch this table.
create table if not exists public.notification_devices (
  device_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text,
  platform text not null,
  time_zone text not null default 'UTC',
  followed_shows jsonb not null default '[]'::jsonb,
  watched_episode_ids bigint[] not null default '{}',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The web app's push subscription, and the time up to which episodes have been announced.
alter table public.notification_devices add column if not exists web_push jsonb;
alter table public.notification_devices add column if not exists last_digest_at timestamptz not null default now();
-- Release dates as they were at the last notification, to notice when they change.
alter table public.notification_devices add column if not exists release_dates jsonb;
alter table public.notification_devices drop constraint if exists notification_devices_platform_check;
alter table public.notification_devices
  add constraint notification_devices_platform_check check (platform in ('ios', 'android', 'web'));

create unique index if not exists notification_devices_push_token_key
  on public.notification_devices (expo_push_token)
  where expo_push_token is not null;

-- Keys and settings the functions create for themselves, so there are no secrets to copy around.
create table if not exists public.notification_settings (
  id boolean primary key default true check (id),
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  project_url text,
  vapid_public text,
  vapid_private jsonb
);
insert into public.notification_settings (id) values (true) on conflict (id) do nothing;

alter table public.notification_devices enable row level security;
alter table public.notification_settings enable row level security;
revoke all on public.notification_devices from anon, authenticated;
revoke all on public.notification_settings from anon, authenticated;
grant all on public.notification_devices to service_role;
grant all on public.notification_settings to service_role;

-- Checks every 15 minutes whether it is 10:00 or 20:00 for someone. The function decides who gets
-- anything, so nobody hears from it at other times. Scheduling the same name again replaces it.
select cron.schedule(
  'tv-tracker-episode-notifications',
  '*/15 * * * *',
  $$
    select net.http_post(
      url := project_url || '/functions/v1/dispatch-notifications',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', cron_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    )
    from public.notification_settings
    where project_url is not null
  $$
);
