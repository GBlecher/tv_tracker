// Copies the next pages of TVmaze's show list into the database. Called by the schedule in catalog.sql.
import { createClient } from 'npm:@supabase/supabase-js@2';

const PAGES_PER_RUN = 25;
// TVmaze allows 20 requests per 10 seconds.
const PAUSE = 700;
const MAX_TIME = 90_000;
/** A finished copy is good for this long. */
const FRESH = 12 * 60 * 60 * 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** One page of up to 250 shows, or null after the last page. */
async function getPage(page: number): Promise<unknown[] | null> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://api.tvmaze.com/shows?page=${page}`, {
      headers: { 'User-Agent': 'TV Tracker (github.com/GBlecher/tv_tracker)' },
    });
    if (res.status === 404) return null;
    if (res.ok) return res.json();
    if (attempt === 4) throw new Error(`TVmaze answered ${res.status} for page ${page}`);
    await sleep(3000 * attempt);
  }
}

Deno.serve(async (request) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: settings } = await admin.from('notification_settings').select('cron_secret').maybeSingle();
  if (!settings?.cron_secret || request.headers.get('x-cron-secret') !== settings.cron_secret) return respond({ error: 'Not allowed.' }, 401);

  const { data: state, error: stateError } = await admin.from('catalog_sync').select('next_page, finished_at').single();
  if (stateError) return respond({ error: stateError.message }, 500);
  if (state.next_page === 0 && state.finished_at && Date.now() - Date.parse(state.finished_at) < FRESH) return respond({ done: true });

  const started = Date.now();
  let page = state.next_page;
  let changed = 0;
  try {
    for (let i = 0; i < PAGES_PER_RUN && Date.now() - started < MAX_TIME; i++) {
      const shows = await getPage(page);
      if (!shows) {
        const { error } = await admin.from('catalog_sync').update({ next_page: 0, finished_at: new Date().toISOString() }).eq('id', true);
        if (error) throw new Error(error.message);
        return respond({ finished: true, changed });
      }
      const { data, error } = await admin.rpc('save_catalog_page', { shows });
      if (error) throw new Error(`Page ${page}: ${error.message}`);
      changed += data ?? 0;
      page += 1;
      await admin.from('catalog_sync').update({ next_page: page }).eq('id', true);
      await sleep(PAUSE);
    }
    return respond({ next_page: page, changed });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Could not copy the show list:', message);
    return respond({ error: message, next_page: page, changed }, 500);
  }
});
