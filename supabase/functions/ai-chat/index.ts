// Holds the Gemini key on the server. Deploy: supabase functions deploy ai-chat
import { createClient } from 'npm:@supabase/supabase-js@2';
import { screenMessage } from '../_shared/safety.ts';
import { GEMINI_MODEL, SYSTEM_PROMPT, toGeminiContents, type Turn } from '../_shared/prompt.ts';

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGIN') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allow = origin && allowedOrigins.includes(origin) ? origin : '';
  return {
    ...(allow ? { 'Access-Control-Allow-Origin': allow, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
  });

const URGENT_REPLY =
  '**Please get help now.** Call **112** if anyone is in immediate danger. In India, Tele-MANAS **14416** offers mental health support.';

const MAX_BODY_BYTES = 64 * 1024;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(req, { error: 'Sign in required' }, 401);

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return json(req, { error: 'Payload too large' }, 413);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return json(req, { error: 'Sign in required' }, 401);

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 4000) return json(req, { error: 'Message must be 1 to 4000 characters' }, 400);

  // Screen again here: the client cannot be trusted. Never rate limit this path.
  if (screenMessage(text)) return json(req, { reply: URGENT_REPLY });

  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiKey) return json(req, { error: 'AI service not configured' }, 503);

  const { data: allowed, error } = await db.rpc('consume_ai_quota');
  if (error) return json(req, { error: 'Service unavailable' }, 503);
  if (!allowed) return json(req, { error: 'Too many requests. Try again in a few minutes.' }, 429);

  const history: Turn[] = (Array.isArray(body.history) ? body.history : [])
    .filter((t: Turn) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string')
    .slice(-10)
    .map((t: Turn) => ({ role: t.role, content: t.content.slice(0, 4000) }));

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({ contents: toGeminiContents(history, text), systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] } }),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.json().catch(() => null);
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!res.ok || typeof reply !== 'string' || !reply.trim()) {
      console.error('Gemini error', res.status); // Never log message text.
      return json(req, { error: 'AI service error' }, 502);
    }
    return json(req, { reply });
  } catch {
    return json(req, { error: 'AI service timed out' }, 504);
  }
});
