// Pure sync logic: no network or browser APIs here, so it can be unit tested.
import type { AppState } from '../types';

export type Table = 'profiles' | 'conversations' | 'messages' | 'appointments' | 'checklists' | 'saved_articles';
export type Row = Record<string, string | boolean | null>;
export type Op =
  | { kind: 'upsert'; table: Table; row: Row }
  | { kind: 'delete'; table: Table; match: Row };

export type Data = Pick<AppState, 'profile' | 'conversations' | 'appointments' | 'checklist' | 'savedArticleIds'>;
export type Rows = Record<Table, Row[]>;

export const CONFLICT_KEYS: Record<Table, string> = {
  profiles: 'user_id',
  conversations: 'user_id,id',
  messages: 'user_id,id',
  appointments: 'user_id,id',
  checklists: 'user_id',
  saved_articles: 'user_id,article_id',
};

export const emptyData = (): Data => ({
  profile: { name: '', email: '' }, conversations: [], appointments: [], checklist: null, savedArticleIds: [],
});

export function toRows(d: Data, userId: string): Rows {
  const user_id = userId;
  return {
    profiles: d.profile.name || d.profile.email ? [{ user_id, name: d.profile.name, email: d.profile.email }] : [],
    conversations: d.conversations.map((c) => ({ user_id, id: c.id, title: c.title, created_at: c.createdAt, updated_at: c.updatedAt })),
    messages: d.conversations.flatMap((c) =>
      c.messages.map((m) => ({
        user_id, id: m.id, conversation_id: c.id, role: m.role, content: m.content.slice(0, 20000),
        is_emergency: Boolean(m.isEmergency), created_at: m.timestamp,
      }))
    ),
    appointments: d.appointments.map((a) => ({
      user_id, id: a.id, purpose: a.purpose, specialty: a.specialty, provider: a.provider, date: a.date,
      time: a.time, notes: a.notes, status: a.status, created_at: a.createdAt,
    })),
    checklists: d.checklist
      ? [{
          user_id, main_concern: d.checklist.mainConcern, symptom_onset: d.checklist.symptomOnset,
          changes_over_time: d.checklist.changesOverTime, current_medications: d.checklist.currentMedications,
          known_allergies: d.checklist.knownAllergies, questions_for_clinician: d.checklist.questionsForClinician,
          updated_at: d.checklist.updatedAt,
        }]
      : [],
    saved_articles: d.savedArticleIds.map((article_id) => ({ user_id, article_id })),
  };
}

export function fromRows(r: Rows): Data {
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  const chk = r.checklists[0];
  const byTime = [...r.messages].sort((a, b) => Date.parse(s(a.created_at)) - Date.parse(s(b.created_at)));
  return {
    profile: { name: s(r.profiles[0]?.name), email: s(r.profiles[0]?.email) },
    conversations: r.conversations.map((c) => ({
      id: s(c.id), title: s(c.title), createdAt: s(c.created_at), updatedAt: s(c.updated_at),
      messages: byTime.filter((m) => m.conversation_id === c.id).map((m) => ({
        id: s(m.id), role: m.role === 'user' ? 'user' : 'assistant', content: s(m.content),
        timestamp: s(m.created_at), isEmergency: m.is_emergency === true,
      })),
    })),
    appointments: r.appointments.map((a) => ({
      id: s(a.id), purpose: s(a.purpose), specialty: s(a.specialty), provider: s(a.provider), date: s(a.date),
      time: s(a.time).slice(0, 5), notes: s(a.notes), status: s(a.status) as 'upcoming', createdAt: s(a.created_at),
    })),
    checklist: chk
      ? {
          id: 'chk', mainConcern: s(chk.main_concern), symptomOnset: s(chk.symptom_onset),
          changesOverTime: s(chk.changes_over_time), currentMedications: s(chk.current_medications),
          knownAllergies: s(chk.known_allergies), questionsForClinician: s(chk.questions_for_clinician),
          updatedAt: s(chk.updated_at),
        }
      : null,
    savedArticleIds: r.saved_articles.map((x) => s(x.article_id)),
  };
}

const rowId = (table: Table, row: Row) => CONFLICT_KEYS[table].split(',').map((k) => row[k]).join('|');
const matchOf = (table: Table, row: Row): Row => Object.fromEntries(CONFLICT_KEYS[table].split(',').map((k) => [k, row[k]]));

/** The writes that turn `before` into `after`, ordered to satisfy the database constraints. */
export function diffData(before: Data, after: Data, userId: string): Op[] {
  const a = toRows(before, userId);
  const b = toRows(after, userId);
  const upserts: Op[] = [];
  const deletes: Op[] = [];
  // Parents first. Appointments that free a slot go before ones that take it.
  const order: Table[] = ['profiles', 'conversations', 'messages', 'appointments', 'checklists', 'saved_articles'];
  for (const table of order) {
    const old = new Map(a[table].map((row) => [rowId(table, row), JSON.stringify(row)]));
    const changed = b[table].filter((row) => old.get(rowId(table, row)) !== JSON.stringify(row));
    if (table === 'appointments') changed.sort((x, y) => Number(x.status === 'upcoming') - Number(y.status === 'upcoming'));
    upserts.push(...changed.map((row): Op => ({ kind: 'upsert', table, row })));
    const kept = new Set(b[table].map((row) => rowId(table, row)));
    deletes.unshift(...a[table].filter((row) => !kept.has(rowId(table, row))).map((row): Op => ({ kind: 'delete', table, match: matchOf(table, row) })));
  }
  return [...deletes, ...upserts];
}

export class SlotTakenError extends Error {}
/** The database will never accept this record, so retrying it is pointless. */
export class RejectedError extends Error {}

/** Applies every op. Refused records are skipped and reported; any other failure stops. */
export async function applyOps(ops: Op[], apply: (op: Op) => Promise<void>): Promise<{ slotTaken: boolean; rejected: boolean }> {
  let slotTaken = false;
  let rejected = false;
  for (const op of ops) {
    try {
      await apply(op);
    } catch (e) {
      if (e instanceof SlotTakenError) slotTaken = true;
      else if (e instanceof RejectedError) rejected = true;
      else throw e;
    }
  }
  return { slotTaken, rejected };
}

/** Re-applies edits made between `before` and `after` on top of a fresh server copy. */
export function rebase(server: Data, before: Data, after: Data, userId: string): Data {
  const ops = diffData(before, after, userId);
  if (!ops.length) return server;
  const rows = toRows(server, userId);
  for (const op of ops) {
    const key = op.kind === 'upsert' ? op.row : op.match;
    const id = rowId(op.table, key);
    const at = rows[op.table].findIndex((row) => rowId(op.table, row) === id);
    if (op.kind === 'delete') {
      if (at >= 0) rows[op.table].splice(at, 1);
    } else if (at >= 0) rows[op.table][at] = op.row;
    else rows[op.table].push(op.row);
  }
  return fromRows(rows);
}

/** Demo records are samples, so they are never uploaded to a real account. */
export function withoutSeed(d: Data): Data {
  return {
    ...d,
    profile: d.profile.name === 'Demo User' ? { name: '', email: '' } : d.profile,
    appointments: d.appointments.filter((a) => !['apt-1', 'apt-2', 'apt-3'].includes(a.id)),
    conversations: d.conversations.filter((c) => c.id !== 'conv-1' && c.messages.length > 0),
    savedArticleIds: d.savedArticleIds,
  };
}

export const hasData = (d: Data) =>
  d.appointments.length + d.conversations.length + d.savedArticleIds.length > 0 || d.checklist !== null || d.profile.name !== '';
