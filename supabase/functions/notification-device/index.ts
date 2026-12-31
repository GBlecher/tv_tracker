// Registers a phone or browser for episode notifications. Called by the app with the user's session.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DEVICES = 'notification_devices';
const SETTINGS = 'notification_settings';
const headers = {
  'Content-Type': 'application/json',
  // The web app calls this from another origin. Access is decided by the session, not the origin.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const respond = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers });

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const isFollowedShow = (v: unknown) =>
  isObject(v) &&
  Number.isSafeInteger(v.id) &&
  Number(v.id) > 0 &&
  typeof v.name === 'string' &&
  v.name.length <= 300 &&
  typeof v.addedAt === 'number' &&
  Number.isFinite(v.addedAt);

/** Only real push services, so the server can't be made to call arbitrary addresses. */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/;
function isWebPush(v: unknown) {
  if (!isObject(v) || typeof v.endpoint !== 'string' || v.endpoint.length > 2000 || !isObject(v.keys)) return false;
  if (!/^[\w-]{80,100}$/.test(String(v.keys.p256dh)) || !/^[\w-]{20,30}$/.test(String(v.keys.auth))) return false;
  try {
    const url = new URL(v.endpoint);
    return url.protocol === 'https:' && !url.port && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}
const isTimeZone = (v: unknown) => {
  try {
    return typeof v === 'string' && v.length <= 100 && !!new Intl.DateTimeFormat('en', { timeZone: v });
  } catch {
    return false;
  }
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405);
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return respond({ error: 'Sign in first.' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return respond({ error: 'Your session has expired. Sign in again.' }, 401);
  const userId = auth.user.id;

  const input: unknown = await request.json().catch(() => null);
  if (!isObject(input)) return respond({ error: 'Invalid request.' }, 400);
  const fail = (what: string, message?: string) => {
    console.error(`${what}:`, message);
    return respond({ error: `${what}.` }, 500);
  };

  if (input.action === 'config') {
    const read = () => admin.from(SETTINGS).select('project_url, vapid_public').maybeSingle();
    let { data: settings, error } = await read();
    if (error || !settings) return fail('Notifications are not set up on the server', error?.message);
    if (settings.project_url !== url) await admin.from(SETTINGS).update({ project_url: url }).eq('id', true);
    if (!settings.vapid_public) {
      const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
      const vapid_public = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const vapid_private = await crypto.subtle.exportKey('jwk', pair.privateKey);
      // If two devices get here at once, the first one's keys win.
      await admin.from(SETTINGS).update({ vapid_public, vapid_private }).is('vapid_public', null);
      ({ data: settings, error } = await read());
      if (error || !settings?.vapid_public) return fail('Could not create notification keys', error?.message);
    }
    return respond({ vapidPublicKey: settings.vapid_public });
  }

  const deviceId = input.deviceId;
  if (typeof deviceId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(deviceId))
    return respond({ error: 'Invalid device ID.' }, 400);
  const { data: existing, error: lookupError } = await admin
    .from(DEVICES)
    .select('user_id, enabled')
    .eq('device_id', deviceId)
    .maybeSingle();
  if (lookupError) return fail('Could not load this device', lookupError.message);
  const now = new Date().toISOString();

  if (input.action === 'sync') {
    const web = input.platform === 'web';
    if (!web && input.platform !== 'ios' && input.platform !== 'android') return respond({ error: 'Invalid platform.' }, 400);
    if (web ? !isWebPush(input.webPush) : !/^Expo(nent)?PushToken\[[^\]]+\]$/.test(String(input.pushToken)))
      return respond({ error: 'This browser or phone gave an unknown push address.' }, 400);
    if (!isTimeZone(input.timeZone)) return respond({ error: 'Invalid time zone.' }, 400);
    if (!Array.isArray(input.shows) || input.shows.length > 500 || !input.shows.every(isFollowedShow))
      return respond({ error: 'Invalid followed shows.' }, 400);
    const watched = input.watchedEpisodeIds;
    if (!Array.isArray(watched) || watched.length > 50000 || !watched.every((id) => Number.isSafeInteger(id) && id > 0))
      return respond({ error: 'Invalid watched episodes.' }, 400);

    const continuing = existing?.enabled && existing.user_id === userId;
    const { error } = await admin.from(DEVICES).upsert(
      {
        device_id: deviceId,
        user_id: userId,
        platform: input.platform,
        web_push: web ? input.webPush : null,
        expo_push_token: web ? null : input.pushToken,
        time_zone: input.timeZone,
        followed_shows: input.shows,
        watched_episode_ids: watched,
        enabled: true,
        updated_at: now,
        // Start from now when notifications are switched on, not with everything that aired before.
        ...(continuing ? {} : { last_digest_at: now }),
      },
      { onConflict: 'device_id' }
    );
    return error ? fail('Could not save this device', error.message) : respond({ ok: true });
  }

  if (!existing || existing.user_id !== userId)
    return input.action === 'disable' ? respond({ ok: true }) : respond({ error: 'Turn on notifications first.' }, 404);

  if (input.action === 'disable') {
    const { error } = await admin
      .from(DEVICES)
      .update({ enabled: false, web_push: null, expo_push_token: null, updated_at: now })
      .eq('device_id', deviceId);
    return error ? fail('Could not turn off notifications', error.message) : respond({ ok: true });
  }

  if (input.action === 'test') {
    const { data: settings } = await admin.from(SETTINGS).select('cron_secret').maybeSingle();
    const response = await fetch(`${url}/functions/v1/dispatch-notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': settings?.cron_secret ?? '' },
      body: JSON.stringify({ testDeviceId: deviceId }),
    });
    const result = await response.json().catch(() => null);
    if (result?.sent === 1) return respond({ ok: true });
    return fail('The test notification could not be sent', result?.errors?.join('; ') ?? `status ${response.status}`);
  }
  return respond({ error: 'Unknown action.' }, 400);
});
