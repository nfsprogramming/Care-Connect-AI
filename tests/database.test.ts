// Runs the real migration on an in-process Postgres, with a stand-in for Supabase's auth schema.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { applyOps, diffData, emptyData, fromRows, SlotTakenError, RejectedError, rebase, CONFLICT_KEYS, type Data, type Op, type Rows, type Table } from '../src/backend/sync.ts';

const ASHA = '00000000-0000-0000-0000-00000000000a';
const RAVI = '00000000-0000-0000-0000-00000000000b';

const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261231000000_init.sql', import.meta.url), 'utf8'));
await db.exec(`insert into auth.users values ('${ASHA}'), ('${RAVI}')`);

const as = async (uid: string) => db.exec(`reset role; set test.uid = '${uid}'; set role authenticated;`);

// The same statements the API runs for upsert and delete.
async function apply(op: Op) {
  const cols = Object.keys(op.kind === 'upsert' ? op.row : op.match);
  const values = Object.values(op.kind === 'upsert' ? op.row : op.match);
  const sql =
    op.kind === 'upsert'
      ? `insert into ${op.table} (${cols}) values (${cols.map((_, i) => `$${i + 1}`)}) on conflict (${CONFLICT_KEYS[op.table]}) do update set ${cols.map((c) => `${c} = excluded.${c}`)}`
      : `delete from ${op.table} where ${cols.map((c, i) => `${c} = $${i + 1}`).join(' and ')}`;
  try {
    await db.query(sql, values);
  } catch (e) {
    if ((e as { code?: string }).code === '23505' && op.table === 'appointments') throw new SlotTakenError();
    if (/^2[23]/.test((e as { code?: string }).code ?? '')) throw new RejectedError();
    throw e;
  }
}

async function pull(): Promise<Data> {
  const out = {} as Rows;
  for (const t of Object.keys(CONFLICT_KEYS) as Table[]) {
    out[t] = (await db.query(`select *${t === 'appointments' ? ', date::text as date' : ''} from ${t}`)).rows.map((r) =>
      Object.fromEntries(Object.entries(r as object).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]))
    ) as Rows[Table];
  }
  return fromRows(out);
}

const now = '2026-12-31T00:00:00.000Z';
const apt = { id: 'a1', purpose: 'Check-up', specialty: 'General Medicine', provider: 'Dr. A', date: '2027-01-05', time: '10:00', notes: '', status: 'upcoming' as const, createdAt: now };
const full: Data = {
  profile: { name: 'Asha', email: 'asha@example.com' },
  conversations: [{ id: 'c1', title: 'Sleep', createdAt: now, updatedAt: now, messages: [{ id: 'm1', role: 'user', content: 'hi', timestamp: now, isEmergency: false }] }],
  appointments: [apt],
  checklist: { id: 'chk', mainConcern: 'x', symptomOnset: '', changesOverTime: '', currentMedications: '', knownAllergies: '', questionsForClinician: '', updatedAt: now },
  savedArticleIds: ['art-1'],
};

test('data survives a round trip', async () => {
  await as(ASHA);
  await applyOps(diffData(emptyData(), full, ASHA), apply);
  assert.deepEqual(await pull(), full);
});

test('users cannot read or write each other’s rows', async () => {
  await as(RAVI);
  assert.deepEqual(await pull(), emptyData());
  await assert.rejects(db.query(`insert into saved_articles (user_id, article_id) values ('${ASHA}', 'x')`), /row-level security/);
  await db.query(`delete from appointments`);
  await as(ASHA);
  assert.equal((await pull()).appointments.length, 1);
});

test('a slot cannot be booked twice', async () => {
  await as(RAVI);
  const result = await applyOps(diffData(emptyData(), { ...emptyData(), appointments: [{ ...apt, id: 'r1' }] }, RAVI), apply);
  assert.equal(result.slotTaken, true);
  assert.equal((await pull()).appointments.length, 0);
});

test('a refused record does not block the ones after it', async () => {
  await as(RAVI);
  const next = { ...emptyData(), appointments: [{ ...apt, id: 'bad', date: '2027-03-01', notes: 'n'.repeat(2001) }, { ...apt, id: 'good', date: '2027-03-02' }], savedArticleIds: ['art-9'] };
  const result = await applyOps(diffData(emptyData(), next, RAVI), apply);
  assert.equal(result.rejected, true);
  const saved = await pull();
  assert.deepEqual([saved.appointments.map((a) => a.id), saved.savedArticleIds], [['good'], ['art-9']]);
});

test('edits made while the server copy was loading are kept', () => {
  const server = { ...emptyData(), appointments: [apt] };
  const typed = { ...emptyData(), checklist: full.checklist, savedArticleIds: ['art-2'] };
  const merged = rebase(server, emptyData(), typed, ASHA);
  assert.deepEqual([merged.appointments.length, merged.checklist?.mainConcern, merged.savedArticleIds], [1, 'x', ['art-2']]);
  assert.equal(rebase(server, typed, typed, ASHA), server);
});

test('deleting a conversation removes its messages', async () => {
  await as(ASHA);
  await applyOps(diffData(full, { ...full, conversations: [] }, ASHA), apply);
  assert.equal((await db.query('select 1 from messages')).rows.length, 0);
});

test('appointment changes are audited and the log is read-only', async () => {
  await as(ASHA);
  assert.ok((await db.query('select 1 from audit_log')).rows.length >= 1);
  await assert.rejects(db.query('delete from audit_log'), /permission denied/);
});

test('AI requests are limited to 20 per window', async () => {
  await as(ASHA);
  const results = [];
  for (let i = 0; i < 21; i++) results.push((await db.query<{ ok: boolean }>('select consume_ai_quota() as ok')).rows[0].ok);
  assert.deepEqual([results.filter(Boolean).length, results[20]], [20, false]);
});

test('anonymous visitors get nothing', async () => {
  await db.exec('reset role; set role anon;');
  await assert.rejects(db.query('select * from appointments'), /permission denied/);
  await assert.rejects(db.query('select delete_my_account()'), /permission denied/);
});

test('account deletion removes everything, for that user only', async () => {
  await as(ASHA);
  await db.query('select delete_my_account()');
  await db.exec('reset role');
  for (const t of [...Object.keys(CONFLICT_KEYS), 'audit_log', 'ai_requests'])
    assert.equal((await db.query(`select 1 from ${t} where user_id = '${ASHA}'`)).rows.length, 0, t);
  assert.equal((await db.query('select 1 from auth.users')).rows.length, 1);
});
