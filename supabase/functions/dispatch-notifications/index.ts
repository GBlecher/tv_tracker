// Sends at most one notification at 10:00 and one at 20:00 in each device's own time zone, covering
// the episodes and movies that came out since the previous one and any release dates that changed. Called every 15 minutes by supabase/notifications.sql.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const DEVICES = 'notification_devices';
const SETTINGS = 'notification_settings';
const DIGEST_HOURS = [10, 20];
/** After a longer outage, wait for the next digest rather than notify at an odd hour. */
const MAX_LATE = 90 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

interface TvMazeEpisode {
  id: number;
  season: number;
  number: number | null;
  airdate: string;
  airstamp: string | null;
}
interface WebPushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
/** Release dates as they were at the previous digest, to notice when they change. */
interface Releases {
  /** By show, its episodes still to come and when. */
  shows: Record<string, Record<string, string>>;
  movies: Record<string, string | null>;
}
interface SavedMovie {
  id: number;
  title: string;
  date: string | null;
  addedAt: number;
  watchedAt: number | null;
  removed?: boolean;
}
interface DeviceRow {
  device_id: string;
  user_id: string;
  expo_push_token: string | null;
  web_push: WebPushSubscription | null;
  platform: 'ios' | 'android' | 'web';
  time_zone: string;
  followed_shows: { id: number; name: string; addedAt: number }[];
  watched_episode_ids: number[];
  last_digest_at: string;
  release_dates: Releases | null;
}
interface Settings {
  cron_secret: string;
  vapid_public: string | null;
  vapid_private: JsonWebKey | null;
}
interface Message {
  title: string;
  body: string;
  path: string;
}
/** The phone or browser no longer accepts notifications (app removed, permission withdrawn). */
class GoneError extends Error {}

// ---- When ----

/** UTC time of a wall-clock hour in a time zone. */
function zonedTime(timeZone: string, day: Date, hour: number) {
  const wanted = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour);
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
  let guess = wanted;
  // Twice, because the first correction can cross a daylight saving change.
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(format.formatToParts(guess).map((x) => [x.type, Number(x.value)]));
    guess += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  return guess;
}

/** The latest 10:00 or 20:00 that has passed in the time zone. */
export function latestDigestTime(timeZone: string, now: number) {
  const times = [-1, 0, 1].flatMap((offset) =>
    DIGEST_HOURS.map((hour) => zonedTime(timeZone, new Date(now + offset * DAY), hour))
  );
  return Math.max(...times.filter((t) => t <= now));
}

// ---- What ----

const episodeCache = new Map<number, Promise<TvMazeEpisode[]>>();

function fetchEpisodes(showId: number): Promise<TvMazeEpisode[]> {
  let hit = episodeCache.get(showId);
  if (!hit) {
    hit = (async () => {
      for (let attempt = 0; ; attempt++) {
        const response = await fetch(`https://api.tvmaze.com/shows/${showId}/episodes`);
        if (response.ok) return ((await response.json()) as TvMazeEpisode[]).filter((e) => e.number !== null);
        await response.body?.cancel();
        if (response.status === 404) return []; // Removed from TVmaze.
        if (response.status !== 429 || attempt >= 4) throw new Error(`TVmaze returned ${response.status} for show ${showId}`);
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      }
    })();
    episodeCache.set(showId, hit);
  }
  return hit;
}

const airedAt = (e: TvMazeEpisode) => Date.parse(e.airstamp ?? (e.airdate ? `${e.airdate}T12:00:00Z` : ''));

/** Unwatched episodes of followed shows that came out in (from, to]. */
async function newEpisodes(device: DeviceRow, from: number, to: number) {
  const watched = new Set(device.watched_episode_ids ?? []);
  const shows = Array.isArray(device.followed_shows) ? device.followed_shows : [];
  const found: { episodeId: number; showName: string }[] = [];
  for (let i = 0; i < shows.length; i += 4) {
    const batch = shows.slice(i, i + 4);
    const lists = await Promise.all(batch.map((show) => fetchEpisodes(show.id)));
    batch.forEach((show, n) => {
      for (const episode of lists[n]) {
        const at = airedAt(episode);
        if (at > from && at <= to && at > (show.addedAt || 0) && !watched.has(episode.id))
          found.push({ episodeId: episode.id, showName: show.name });
      }
    });
  }
  return found;
}

/** Small corrections to a time aren't worth a notification. */
const MIN_SHIFT = 15 * 60 * 1000;

const sameDay = (a: number, b: number, timeZone: string) =>
  new Date(a).toLocaleDateString('en-GB', { timeZone }) === new Date(b).toLocaleDateString('en-GB', { timeZone });
function dayText(at: number, timeZone: string, now: number) {
  const far = Math.abs(at - now) > 300 * DAY;
  return new Date(at).toLocaleDateString('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', year: far ? 'numeric' : undefined });
}
const clock = (at: number, timeZone: string) =>
  new Date(at).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });

/** What changed in the episodes still to come, at most one line per show, and how they stand now. */
async function showChanges(device: DeviceRow, now: number) {
  const zone = device.time_zone;
  const watched = new Set(device.watched_episode_ids ?? []);
  const dates: Releases['shows'] = {};
  const changes: Message[] = [];
  for (const show of Array.isArray(device.followed_shows) ? device.followed_shows : []) {
    const episodes = (await fetchEpisodes(show.id)).sort((a, b) => a.season - b.season || a.number! - b.number!);
    const coming = episodes.filter((e) => airedAt(e) > now);
    dates[show.id] = Object.fromEntries(coming.map((e) => [e.id, new Date(airedAt(e)).toISOString()]));

    const old = device.release_dates?.shows?.[show.id];
    if (!old) continue; // Nothing to compare with yet.
    for (const e of episodes) {
      if (watched.has(e.id)) continue;
      const before = old[e.id] ? Date.parse(old[e.id]) : null;
      const at = airedAt(e);
      const name = `${show.name} S${e.season} E${e.number}`;
      let body: string | null = null;
      if (before !== null && !Number.isFinite(at)) body = `${name} no longer has a date. It was ${dayText(before, zone, now)}.`;
      else if (before !== null && at > now && Math.abs(at - before) >= MIN_SHIFT)
        body = sameDay(at, before, zone)
          ? `${name} is now at ${clock(at, zone)} on ${dayText(at, zone, now)} (was ${clock(before, zone)}).`
          : `${name} is now on ${dayText(at, zone, now)} (was ${dayText(before, zone, now)}).`;
      else if (before === null && at > now && e.number === 1) body = `${show.name} season ${e.season} starts on ${dayText(at, zone, now)}.`;
      if (!body) continue;
      changes.push({ title: before === null ? 'New season date' : 'Release date changed', body, path: `/episode/${e.id}` });
      break;
    }
  }
  return { dates, changes };
}

/** Saved movies that came out in (from, to], release dates that changed, and how they stand now. */
export function movieNews(
  movies: SavedMovie[],
  current: Map<number, string | null>,
  old: Releases['movies'] | undefined,
  timeZone: string,
  from: number,
  to: number
) {
  const dates: Releases['movies'] = {};
  const out: Message[] = [];
  const changes: Message[] = [];
  const day = (iso: string) => dayText(Date.parse(`${iso}T12:00:00Z`), 'UTC', to);
  for (const m of movies) {
    const date = current.has(m.id) ? current.get(m.id)! : old?.[m.id] !== undefined ? old[m.id] : m.date;
    dates[m.id] = date;
    const path = `/movie/${m.id}`;
    const at = date ? zonedTime(timeZone, new Date(`${date}T00:00:00Z`), 0) : null;
    if (at !== null && at > from && at <= to && m.addedAt < at) out.push({ title: 'New movie', body: `${m.title} is out.`, path });
    else if (old && m.id in old && old[m.id] !== date && (at === null || at > to)) {
      const was = old[m.id];
      changes.push({
        title: was ? 'Release date changed' : 'Release date announced',
        body: !date
          ? `${m.title} no longer has a release date. It was ${day(was!)}.`
          : was
            ? `${m.title} now comes out on ${day(date)} (was ${day(was)}).`
            : `${m.title} comes out on ${day(date)}.`,
        path,
      });
    }
  }
  return { dates, out, changes };
}

/** Unwatched movies on the user's list that may still come out or be postponed. */
async function comingMovies(admin: SupabaseClient, userId: string, now: number) {
  const { data, error } = await admin.from('movie_state').select('data').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const since = new Date(now - 30 * DAY).toISOString().slice(0, 10);
  return (Object.values(data?.data ?? {}) as SavedMovie[]).filter(
    (m) => m && Number.isSafeInteger(m.id) && typeof m.title === 'string' && !m.removed && !m.watchedAt && (!m.date || m.date >= since)
  );
}

async function currentMovieDates(ids: number[], cronSecret: string) {
  const found = new Map<number, string | null>();
  for (let i = 0; i < ids.length; i += 80) {
    const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/movies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': cronSecret },
      body: JSON.stringify({ action: 'many', ids: ids.slice(i, i + 80) }),
    });
    if (!response.ok) throw new Error(`The movies function returned ${response.status}`);
    for (const m of ((await response.json()) as { movies: { id: number; date: string | null }[] }).movies) found.set(m.id, m.date);
  }
  return found;
}

/** Movies never stand in the way of the episodes: when something fails, their dates are compared next time. */
async function movieDigest(admin: SupabaseClient, device: DeviceRow, from: number, to: number, cronSecret: string) {
  const old = device.release_dates?.movies;
  try {
    const movies = await comingMovies(admin, device.user_id, to);
    const current = await currentMovieDates(movies.map((m) => m.id), cronSecret).catch((error) => {
      console.error('Could not check movie dates:', error.message);
      return new Map<number, string | null>();
    });
    return movieNews(movies, current, old, device.time_zone, from, to);
  } catch (error) {
    console.error('Could not load movies:', error instanceof Error ? error.message : error);
    return { dates: old ?? {}, out: [], changes: [] };
  }
}

/** Everything in one notification: a newer one replaces the last, and two at once would be one too many. */
export function combine(parts: Message[]): Message | null {
  if (parts.length <= 1) return parts[0] ?? null;
  const shown = parts.slice(0, parts.length > 4 ? 3 : 4).map((p) => p.body);
  if (parts.length > 4) shown.push(`And ${parts.length - 3} more.`);
  return { title: 'TV Tracker', body: shown.join('\n'), path: '/calendar' };
}

export function digestMessage(episodes: { episodeId: number; showName: string }[]): Message | null {
  if (episodes.length === 0) return null;
  if (episodes.length === 1)
    return {
      title: 'New episode',
      body: `A new episode of ${episodes[0].showName} is out.`,
      path: `/episode/${episodes[0].episodeId}`,
    };
  return { title: 'New episodes', body: 'You have new episodes out.', path: '/' };
}

// ---- Web Push (RFC 8291 encryption, RFC 8292 VAPID) ----

const text = new TextEncoder();
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource));
}

async function encrypt(subscription: WebPushSubscription, payload: string) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const theirPublic = fromBase64Url(subscription.keys.p256dh);
  const ours = (await crypto.subtle.generateKey(curve, true, ['deriveBits'])) as CryptoKeyPair;
  const ourPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ours.publicKey));
  const theirKey = await crypto.subtle.importKey('raw', theirPublic as BufferSource, curve, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, ours.privateKey, 256));
  const one = new Uint8Array([1]);

  const keyMaterial = await hmac(
    await hmac(fromBase64Url(subscription.keys.auth), shared),
    concat(text.encode('WebPush: info\0'), theirPublic, ourPublic, one)
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, keyMaterial);
  const key = (await hmac(prk, concat(text.encode('Content-Encoding: aes128gcm\0'), one))).slice(0, 16);
  const nonce = (await hmac(prk, concat(text.encode('Content-Encoding: nonce\0'), one))).slice(0, 12);

  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const plain = concat(text.encode(payload), new Uint8Array([2])); // 2 marks the last record.
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain as BufferSource));
  return concat(salt, new Uint8Array([0, 0, 16, 0, ourPublic.length]), ourPublic, sealed);
}

async function vapidHeader(endpoint: string, settings: Settings) {
  const key = await crypto.subtle.importKey(
    'jwk',
    settings.vapid_private!,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const part = (value: unknown) => toBase64Url(text.encode(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: Deno.env.get('SUPABASE_URL'),
  })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(unsigned));
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${settings.vapid_public}`;
}

async function sendWebPush(subscription: WebPushSubscription, message: Message, settings: Settings) {
  if (!settings.vapid_public || !settings.vapid_private) throw new Error('Web push keys are missing');
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(subscription.endpoint, settings),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(10 * 60 * 60), // Until the next digest.
      Urgency: 'normal',
    },
    body: (await encrypt(subscription, JSON.stringify(message))) as BodyInit,
  });
  const detail = await response.text();
  if (response.status === 404 || response.status === 410) throw new GoneError('Subscription expired');
  if (!response.ok) throw new Error(`Push service returned ${response.status}: ${detail.slice(0, 200)}`);
}

async function sendExpoPush(token: string, message: Message) {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      to: token,
      title: message.title,
      body: message.body,
      sound: 'default',
      channelId: 'episodes',
      data: { kind: 'tv-tracker-catchup', path: message.path },
    }),
  });
  const result = (await response.json()) as { data?: { status?: string; message?: string; details?: { error?: string } } };
  if (result.data?.details?.error === 'DeviceNotRegistered') throw new GoneError('Device not registered');
  if (!response.ok || result.data?.status === 'error')
    throw new Error(result.data?.message ?? `Expo Push returned ${response.status}`);
}

function send(device: DeviceRow, message: Message, settings: Settings) {
  if (device.platform === 'web' && device.web_push) return sendWebPush(device.web_push, message, settings);
  if (device.expo_push_token) return sendExpoPush(device.expo_push_token, message);
  throw new GoneError('No push address');
}

// ---- Run ----

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed.', { status: 405 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data: settings, error: settingsError } = await admin
    .from(SETTINGS)
    .select('cron_secret, vapid_public, vapid_private')
    .maybeSingle<Settings>();
  if (settingsError || !settings) {
    console.error('Could not load notification settings:', settingsError?.message);
    return new Response('Notification service is not configured.', { status: 500 });
  }
  if (request.headers.get('x-cron-secret') !== settings.cron_secret) return new Response('Not allowed.', { status: 401 });

  const { testDeviceId } = (await request.json().catch(() => ({}))) as { testDeviceId?: string };
  const devices: DeviceRow[] = [];
  for (let from = 0; ; from += 500) {
    let query = admin
      .from(DEVICES)
      .select('device_id, user_id, release_dates, expo_push_token, web_push, platform, time_zone, followed_shows, watched_episode_ids, last_digest_at')
      .eq('enabled', true);
    if (testDeviceId) query = query.eq('device_id', testDeviceId);
    const { data, error } = await query.order('device_id').range(from, from + 499);
    if (error) {
      console.error('Could not load notification devices:', error.message);
      return new Response('Could not load notification devices.', { status: 500 });
    }
    devices.push(...(data as DeviceRow[]));
    if (data.length < 500) break;
  }

  const now = Date.now();
  const errors: string[] = [];
  let sent = 0;
  const setDevice = (id: string, change: Record<string, unknown>) =>
    admin.from(DEVICES).update({ ...change, updated_at: new Date(now).toISOString() }).eq('device_id', id);

  for (const device of devices) {
    let undo: Pick<DeviceRow, 'last_digest_at' | 'release_dates'> | null = null;
    try {
      if (testDeviceId) {
        await send(device, { title: 'TV Tracker', body: 'Notifications are working.', path: '/' }, settings);
        sent++;
        continue;
      }
      const due = latestDigestTime(device.time_zone, now);
      const from = Date.parse(device.last_digest_at);
      if (from >= due || now - due > MAX_LATE) continue;
      const episodes = digestMessage(await newEpisodes(device, from, due));
      const shows = await showChanges(device, due);
      const movies = await movieDigest(admin, device, from, due, settings.cron_secret);
      const message = combine([...(episodes ? [episodes] : []), ...movies.out, ...shows.changes, ...movies.changes]);

      // Claim this digest before sending, so an overlapping run can't send it twice.
      const { data: claimed, error } = await setDevice(device.device_id, {
        last_digest_at: new Date(due).toISOString(),
        release_dates: { shows: shows.dates, movies: movies.dates },
      })
        .eq('last_digest_at', device.last_digest_at)
        .select('device_id');
      if (error) throw new Error(error.message);
      if (!claimed.length || !message) continue;
      undo = { last_digest_at: device.last_digest_at, release_dates: device.release_dates };
      await send(device, message, settings);
      sent++;
    } catch (error) {
      if (error instanceof GoneError) {
        await setDevice(device.device_id, { enabled: false, web_push: null, expo_push_token: null });
      } else if (undo) {
        await setDevice(device.device_id, undo); // Try again in 15 minutes.
      }
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Notification for ${device.device_id} failed:`, reason);
      errors.push(reason);
    }
  }
  episodeCache.clear();
  return Response.json({ devices: devices.length, sent, errors }, { status: errors.length ? 207 : 200 });
});
