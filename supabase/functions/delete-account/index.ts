// Deletes the signed-in user's account. Their shows, movies and devices go with it (on delete cascade).
import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Content-Type': 'application/json',
  // The web app calls this from another origin. Access is decided by the session, not the origin.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const respond = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405);
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return respond({ error: 'Sign in first.' }, 401);
  const input = await request.json().catch(() => null);
  if (input?.confirm !== true) return respond({ error: 'Not confirmed.' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  // Only ever the account the session belongs to; the request can't name another one.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return respond({ error: 'Your session has expired. Sign in again.' }, 401);
  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) {
    console.error('Could not delete an account:', deleteError.message);
    return respond({ error: 'Your account could not be deleted. Try again later.' }, 500);
  }
  return respond({ ok: true });
});
