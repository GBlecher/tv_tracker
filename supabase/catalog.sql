-- A copy of TVmaze's show list, for Discover's "All shows" tab and the suggestions. TVmaze has no way
-- to browse or filter every show. Run in Supabase: SQL Editor > New query > paste > Run, after
-- notifications.sql. Safe to run again. Data: TVmaze, CC BY-SA 4.0.

create table if not exists public.catalog_shows (
  id integer primary key,
  name text not null,
  type text,
  language text,
  genres text[] not null default '{}',
  status text,
  premiered date,
  ended date,
  rating real,
  -- TVmaze's popularity, 0 to 100.
  weight smallint not null default 0,
  runtime smallint,
  average_runtime smallint,
  network jsonb,
  web_channel jsonb,
  image jsonb,
  -- Where it airs, as "web|netflix" or "us|abc", so a streaming service can be looked up.
  channels text[] not null default '{}'
);

create index if not exists catalog_shows_weight_idx on public.catalog_shows (weight desc, id);
create index if not exists catalog_shows_premiered_idx on public.catalog_shows (premiered desc, id);
create index if not exists catalog_shows_name_idx on public.catalog_shows (name);
create index if not exists catalog_shows_genres_idx on public.catalog_shows using gin (genres);
create index if not exists catalog_shows_channels_idx on public.catalog_shows using gin (channels);

-- How far the nightly copy has got.
create table if not exists public.catalog_sync (
  id boolean primary key default true check (id),
  next_page integer not null default 0,
  finished_at timestamptz
);
insert into public.catalog_sync (id) values (true) on conflict (id) do nothing;

-- Anyone may read the list. Only the sync function may change it.
alter table public.catalog_shows enable row level security;
alter table public.catalog_sync enable row level security;
revoke all on public.catalog_shows from anon, authenticated;
revoke all on public.catalog_sync from anon, authenticated;
grant select on public.catalog_shows to anon, authenticated;
grant all on public.catalog_shows to service_role;
grant all on public.catalog_sync to service_role;
drop policy if exists "Anyone can read the show list" on public.catalog_shows;
create policy "Anyone can read the show list" on public.catalog_shows for select to anon, authenticated using (true);

-- Saves one page of TVmaze's list. Unchanged shows aren't rewritten.
create or replace function public.save_catalog_page(shows jsonb) returns integer
language sql security invoker set search_path = '' as $$
  with incoming as (
    select
      (s->>'id')::integer as id, s->>'name' as name, s->>'type' as type, s->>'language' as language,
      array(select jsonb_array_elements_text(s->'genres')) as genres, s->>'status' as status,
      nullif(s->>'premiered', '')::date as premiered, nullif(s->>'ended', '')::date as ended,
      (s#>>'{rating,average}')::real as rating, coalesce((s->>'weight')::smallint, 0) as weight,
      least((s->>'runtime')::integer, 32000)::smallint as runtime,
      least((s->>'averageRuntime')::integer, 32000)::smallint as average_runtime,
      nullif(s->'network', 'null'::jsonb) as network, nullif(s->'webChannel', 'null'::jsonb) as web_channel,
      nullif(s->'image', 'null'::jsonb) as image,
      array_remove(array[
        'web|' || lower(s#>>'{webChannel,name}'),
        lower(coalesce(s#>>'{network,country,code}', '')) || '|' || lower(s#>>'{network,name}')
      ], null) as channels
    from jsonb_array_elements(shows) s
  ), saved as (
    insert into public.catalog_shows as c
      (id, name, type, language, genres, status, premiered, ended, rating, weight, runtime, average_runtime, network, web_channel, image, channels)
    select id, name, type, language, genres, status, premiered, ended, rating, weight, runtime, average_runtime, network, web_channel, image, channels
    from incoming
    on conflict (id) do update set
      name = excluded.name, type = excluded.type, language = excluded.language, genres = excluded.genres,
      status = excluded.status, premiered = excluded.premiered, ended = excluded.ended, rating = excluded.rating,
      weight = excluded.weight, runtime = excluded.runtime, average_runtime = excluded.average_runtime,
      network = excluded.network, web_channel = excluded.web_channel, image = excluded.image, channels = excluded.channels
    where (c.*) is distinct from (excluded.*)
    returning 1
  )
  select count(*)::integer from saved
$$;
revoke all on function public.save_catalog_page(jsonb) from public, anon, authenticated;
grant execute on function public.save_catalog_page(jsonb) to service_role;

-- Shows like each of the given ones: shared genres count most, then popularity, rating and age.
-- Drama and Comedy say little about a show, so they count for less than, say, Crime.
create or replace function public.similar_shows(show_ids integer[], per_show integer default 15)
returns table (source_id integer, score real, show public.catalog_shows)
language sql stable security invoker set search_path = '' as $$
  with source as (
    select * from public.catalog_shows where id = any (show_ids[1:12]) and cardinality(genres) > 0
  )
  select source.id, best.score, best.show
  from source
  cross join lateral (
    select
      c as show,
      (
        0.5 * (
          select coalesce(sum(case when g in ('Drama', 'Comedy') then 0.4 else 1 end) filter (where g = any (c.genres) and g = any (source.genres)), 0)
            / sum(case when g in ('Drama', 'Comedy') then 0.4 else 1 end)
          from (select distinct unnest(c.genres || source.genres) as g) every_genre
        )
        + 0.2 * (c.weight - 60) / 40.0
        + 0.15 * (coalesce(c.rating, 6) - 5) / 5.0
        + 0.15 * greatest(0, 1 - abs(extract(year from c.premiered) - extract(year from coalesce(source.premiered, current_date))) / 20.0)
      )::real as score
    from public.catalog_shows c
    where c.genres && source.genres
      and c.weight >= 60
      and c.type = source.type
      and c.language = source.language
      and c.image is not null
      and c.premiered <= current_date
      and coalesce(c.rating, 6) >= 6
      and c.id <> all (show_ids)
    order by 2 desc, c.weight desc, c.id
    limit least(greatest(per_show, 1), 30)
  ) best
$$;
grant execute on function public.similar_shows(integer[], integer) to anon, authenticated;

-- Copies the list every night between 01:00 and 03:55 UTC, a few pages at a time to respect TVmaze's limits.
select cron.schedule(
  'tv-tracker-catalog',
  '*/5 1-3 * * *',
  $$
    select net.http_post(
      url := project_url || '/functions/v1/sync-catalog',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', cron_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    )
    from public.notification_settings
    where project_url is not null
  $$
);
