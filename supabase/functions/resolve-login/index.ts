// Supabase Edge Function: Secure Server-Side Unified Login Identifier Resolver
// Accepts { identifier, password } where identifier is email, normalized mobile, or username.
// Security guarantees:
// - NEVER exposes a public identifier-to-email lookup endpoint.
// - ALWAYS verifies password via genuine Supabase Auth inside the Edge Function.
// - Returns generic "Invalid login credentials." error to prevent account enumeration.
// - Service-role key stays strictly in server-side Deno.env (never shipped to frontend).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const GENERIC_ERR = { error: 'Invalid login credentials.' };

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const { identifier, password } = await req.json();
    const raw = String(identifier ?? '').trim();
    const pwd = String(password ?? '');
    if (!raw || !pwd) {
      return new Response(JSON.stringify(GENERIC_ERR), { status: 400 });
    }

    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const admin = createClient(url, serviceKey);
    const anon = createClient(url, anonKey);

    let resolvedEmail: string | null = null;
    if (raw.includes('@')) {
      resolvedEmail = raw.toLowerCase();
    } else {
      const normalized = raw.replace(/[^0-9+]/g, '');
      const { data: prof } = normalized.length >= 7
        ? await admin.from('profiles').select('user_id').eq('mobile_login', normalized).maybeSingle()
        : await admin.from('profiles').select('user_id').ilike('username', raw.toLowerCase()).maybeSingle();
      if (prof?.user_id) {
        const { data: userRes } = await admin.auth.admin.getUserById(prof.user_id);
        resolvedEmail = userRes?.user?.email ?? null;
      }
    }

    if (!resolvedEmail) {
      return new Response(JSON.stringify(GENERIC_ERR), { status: 401 });
    }

    const { data, error } = await anon.auth.signInWithPassword({ email: resolvedEmail, password: pwd });
    if (error || !data.session) {
      return new Response(JSON.stringify(GENERIC_ERR), { status: 401 });
    }

    return new Response(JSON.stringify({ session: data.session }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify(GENERIC_ERR), { status: 500 });
  }
});
