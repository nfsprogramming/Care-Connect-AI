import type { AppState, Appointment, Conversation, Message, VisitChecklist } from '../types';
import { createInitialState, STORAGE_KEY } from '../data/seed';
import { isPast } from './date';

// The API key lives only for the browser tab, never in persistent storage.
const KEY_STORAGE = 'careconnect-ai-key';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const hasStrings = (v: unknown, keys: string[]): v is Obj => isObj(v) && keys.every((k) => typeof v[k] === 'string');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Turns whatever was stored into a usable state, dropping only the damaged records. */
export function sanitizeState(input: unknown): AppState {
  const fresh = createInitialState();
  if (!isObj(input)) return fresh;

  const appointments = !Array.isArray(input.appointments)
    ? fresh.appointments
    : (input.appointments.filter(
        (a) =>
          hasStrings(a, ['id', 'purpose', 'specialty', 'provider', 'date', 'time']) &&
          /^\d{4}-\d{2}-\d{2}$/.test(a.date as string) &&
          /^[0-2]\d:[0-5]\d$/.test(a.time as string) &&
          ['upcoming', 'completed', 'cancelled'].includes(a.status as string)
      ) as unknown as Appointment[]).map((a) => ({
        ...a,
        purpose: a.purpose.slice(0, 500),
        notes: typeof a.notes === 'string' ? a.notes.slice(0, 2000) : '',
        createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
        status: a.status === 'upcoming' && isPast(a.date, a.time) ? ('completed' as const) : a.status,
      }));

  const conversations = !Array.isArray(input.conversations)
    ? fresh.conversations
    : (input.conversations.filter((c) => hasStrings(c, ['id'])) as unknown as Conversation[]).map((c) => ({
        ...c,
        title: typeof c.title === 'string' ? c.title.slice(0, 200) : 'Conversation',
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
        updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
        messages: list(c.messages)
          .filter(
            (m) => hasStrings(m, ['id', 'content', 'timestamp']) && (m.role === 'user' || m.role === 'assistant')
          )
          .map((m) => ({
            ...(m as unknown as Message),
            content: (m as unknown as Message).content.slice(0, 20000),
            isEmergency: (m as unknown as Message).isEmergency === true,
          })),
      }));

  const checklist = isObj(input.checklist)
    ? ({
        id: 'chk',
        mainConcern: '', symptomOnset: '', changesOverTime: '', currentMedications: '',
        knownAllergies: '', questionsForClinician: '', updatedAt: new Date().toISOString(),
        ...Object.fromEntries(Object.entries(input.checklist).filter(([, v]) => typeof v === 'string')),
      } as VisitChecklist)
    : null;

  const profile = isObj(input.profile) ? input.profile : {};
  const settings = isObj(input.settings) ? input.settings : {};

  return {
    profile: {
      name: typeof profile.name === 'string' ? profile.name : fresh.profile.name,
      email: typeof profile.email === 'string' ? profile.email : fresh.profile.email,
    },
    conversations,
    activeConversationId: conversations.some((c) => c.id === input.activeConversationId)
      ? (input.activeConversationId as string)
      : conversations[0]?.id ?? null,
    appointments,
    savedArticleIds: Array.isArray(input.savedArticleIds)
      ? [...new Set(input.savedArticleIds.filter((i): i is string => typeof i === 'string'))]
      : fresh.savedArticleIds,
    checklist,
    settings: {
      demoMode: typeof settings.demoMode === 'boolean' ? settings.demoMode : fresh.settings.demoMode,
      assistantName: typeof settings.assistantName === 'string' && settings.assistantName.trim()
        ? settings.assistantName.slice(0, 80)
        : fresh.settings.assistantName,
      reducedMotion: typeof settings.reducedMotion === 'boolean' ? settings.reducedMotion : fresh.settings.reducedMotion,
      fontSize: settings.fontSize === 'large' ? 'large' : 'normal',
      aiConsent: typeof settings.aiConsent === 'boolean' ? settings.aiConsent : fresh.settings.aiConsent,
      apiKey: '',
    },
  };
}

export function parseState(raw: string | null): AppState {
  let state: AppState;
  try {
    state = raw ? sanitizeState(JSON.parse(raw)) : createInitialState();
  } catch {
    state = createInitialState();
  }
  return state;
}

export function loadState(): AppState {
  try {
    const state = parseState(localStorage.getItem(STORAGE_KEY));
    state.settings.apiKey = sessionStorage.getItem(KEY_STORAGE) ?? '';
    return state;
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    const { apiKey, ...settings } = state.settings;
    sessionStorage.setItem(KEY_STORAGE, apiKey ?? '');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, settings }));
  } catch (e) {
    console.warn('Failed to persist state', e);
  }
}
