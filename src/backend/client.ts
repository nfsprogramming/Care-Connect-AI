import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, backendEnabled } from './config';
import { CONFLICT_KEYS, RejectedError, SlotTakenError, fromRows, type Data, type Op, type Rows, type Table } from './sync';
import type { Message } from '../types';

let client: Promise<SupabaseClient> | null = null;

/** Loaded on demand, so local-only builds never download the SDK. */
export function getSupabase(): Promise<SupabaseClient> {
  if (!backendEnabled) return Promise.reject(new Error('Backend is not configured'));
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!));
  return client;
}

export async function pull(): Promise<Data> {
  const db = await getSupabase();
  const tables = Object.keys(CONFLICT_KEYS) as Table[];
  const entries = await Promise.all(
    tables.map(async (table) => {
      // Paged: the API returns at most 1000 rows per request.
      const all: Rows[Table] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from(table).select('*').order(CONFLICT_KEYS[table].split(',').at(-1)!).range(from, from + 999);
        if (error) throw new Error(error.message);
        all.push(...data);
        if (data.length < 1000) return [table, all] as const;
      }
    })
  );
  return fromRows(Object.fromEntries(entries) as Rows);
}

export async function apply(op: Op): Promise<void> {
  const db = await getSupabase();
  const { error } =
    op.kind === 'upsert'
      ? await db.from(op.table).upsert(op.row, { onConflict: CONFLICT_KEYS[op.table] })
      : await db.from(op.table).delete().match(op.match);
  if (!error) return;
  if (error.code === '23505' && op.table === 'appointments') throw new SlotTakenError(error.message);
  // Postgres classes 22 (bad data) and 23 (constraint) fail the same way every time.
  if (/^2[23]/.test(error.code)) throw new RejectedError(error.message);
  throw new Error(error.message);
}

export async function askServer(text: string, history: Message[]): Promise<string> {
  const db = await getSupabase();
  const { data, error } = await db.functions.invoke('ai-chat', {
    body: { text, history: history.slice(-10).map(({ role, content }) => ({ role, content })) },
  });
  if (error) {
    // Show the server's reason, such as the rate limit, when it sends one.
    const reason = await error.context?.json?.().then((b: { error?: string }) => b.error, () => undefined);
    throw new Error(reason ?? 'The AI service could not answer. Try again shortly.');
  }
  if (typeof data?.reply !== 'string' || !data.reply.trim()) {
    throw new Error('The AI service returned an unexpected response.');
  }
  return data.reply;
}
