import React, { createContext, useContext, useEffect, useReducer, useCallback, useRef, useState } from 'react';
import type { AppState, Appointment, Conversation, Message, VisitChecklist } from '../types';
import { loadState, saveState, parseState } from '../utils/storage';
import { createInitialState as initial, STORAGE_KEY } from '../data/seed';
import { useSync } from '../backend/useSync';
import { askServer } from '../backend/client';
import type { Data } from '../backend/sync';
import { createMessage, generateAIResponse, screenMessage } from '../utils/chatEngine';
import { createInitialState } from '../data/seed';
import { useConfirm } from '../components/Confirm';

type Action =
  | { type: 'RESET' }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'FROM_OTHER_TAB'; state: AppState }
  | { type: 'FROM_SERVER'; data: Data | null }
  | { type: 'SET_ACTIVE_CONVERSATION'; id: string | null }
  | { type: 'NEW_CONVERSATION'; id?: string }
  | { type: 'DELETE_CONVERSATION'; id: string }
  | { type: 'RENAME_CONVERSATION'; id: string; title: string }
  | { type: 'ADD_MESSAGE'; conversationId: string; message: Message }
  | { type: 'CLEAR_CONVERSATION'; id: string }
  | { type: 'ADD_APPOINTMENT'; appointment: Appointment }
  | { type: 'UPDATE_APPOINTMENT'; appointment: Appointment }
  | { type: 'CANCEL_APPOINTMENT'; id: string }
  | { type: 'TOGGLE_SAVED_ARTICLE'; id: string }
  | { type: 'SET_CHECKLIST'; checklist: VisitChecklist | null }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<AppState['settings']> }
  | { type: 'UPDATE_PROFILE'; profile: Partial<AppState['profile']> };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'RESET':
      return createInitialState();
    case 'FROM_OTHER_TAB': {
      // Shared data comes from the other tab; the open chat and API key stay ours.
      const keep = action.state.conversations.some((c) => c.id === state.activeConversationId);
      return {
        ...action.state,
        activeConversationId: keep ? state.activeConversationId : action.state.activeConversationId,
        settings: { ...action.state.settings, apiKey: state.settings.apiKey },
      };
    }
    case 'FROM_SERVER': {
      if (!action.data) return initial();
      const keep = action.data.conversations.some((c) => c.id === state.activeConversationId);
      const newest = [...action.data.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      return { ...state, ...action.data, activeConversationId: keep ? state.activeConversationId : newest?.id ?? null };
    }
    case 'CLEAR_HISTORY':
      return { ...state, conversations: [], activeConversationId: null };
    case 'SET_ACTIVE_CONVERSATION':
      return { ...state, activeConversationId: action.id };
    case 'NEW_CONVERSATION': {
      const id = action.id ?? `conv-${Date.now()}`;
      const conv: Conversation = {
        id,
        title: 'New conversation',
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return {
        ...state,
        conversations: [conv, ...state.conversations],
        activeConversationId: id,
      };
    }
    case 'DELETE_CONVERSATION': {
      const remaining = state.conversations.filter((c) => c.id !== action.id);
      return {
        ...state,
        conversations: remaining,
        activeConversationId:
          state.activeConversationId === action.id
            ? remaining[0]?.id ?? null
            : state.activeConversationId,
      };
    }
    case 'RENAME_CONVERSATION':
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.id ? { ...c, title: action.title } : c
        ),
      };
    case 'ADD_MESSAGE': {
      return {
        ...state,
        conversations: state.conversations.map((c) => {
          if (c.id !== action.conversationId) return c;
          const messages = [...c.messages, action.message];
          const title =
            c.messages.length === 0 && action.message.role === 'user'
              ? action.message.content.slice(0, 40) + (action.message.content.length > 40 ? '…' : '')
              : c.title;
          return { ...c, messages, title, updatedAt: new Date().toISOString() };
        }),
      };
    }
    case 'CLEAR_CONVERSATION':
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.id
            ? { ...c, messages: [], updatedAt: new Date().toISOString() }
            : c
        ),
      };
    case 'ADD_APPOINTMENT':
      return { ...state, appointments: [...state.appointments, action.appointment] };
    case 'UPDATE_APPOINTMENT':
      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === action.appointment.id ? action.appointment : a
        ),
      };
    case 'CANCEL_APPOINTMENT':
      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === action.id ? { ...a, status: 'cancelled' as const } : a
        ),
      };
    case 'TOGGLE_SAVED_ARTICLE': {
      const exists = state.savedArticleIds.includes(action.id);
      return {
        ...state,
        savedArticleIds: exists
          ? state.savedArticleIds.filter((id) => id !== action.id)
          : [...state.savedArticleIds, action.id],
      };
    }
    case 'SET_CHECKLIST':
      return { ...state, checklist: action.checklist };
    case 'UPDATE_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'UPDATE_PROFILE':
      return { ...state, profile: { ...state.profile, ...action.profile } };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  sendMessage: (text: string) => Promise<void>;
  /** Conversations still waiting for a reply. */
  pending: string[];
  sync: ReturnType<typeof useSync>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [pending, setPending] = useState<string[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const busy = useRef(new Set<string>());

  // Another tab's change is already stored; writing it back would loop.
  const skipSave = useRef(false);
  useEffect(() => {
    if (skipSave.current) skipSave.current = false;
    else saveState(state);
  }, [state]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      skipSave.current = true;
      dispatch({ type: 'FROM_OTHER_TAB', state: parseState(e.newValue) });
    };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, []);

  const confirmDialog = useConfirm();
  const replace = useCallback((data: Data | null) => dispatch({ type: 'FROM_SERVER', data }), []);
  const sync = useSync(state, replace, () =>
    confirmDialog({
      title: 'Unsaved changes',
      message: 'Some changes are not synced yet and will be lost. Sign out anyway?',
      confirmText: 'Sign out',
      danger: true,
    })
  );
  const signedIn = useRef(false);
  signedIn.current = sync.user !== null;

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim().slice(0, 4000);
    if (!text) return;
    const current = stateRef.current;
    let convId = current.activeConversationId;
    const history = current.conversations.find((c) => c.id === convId)?.messages ?? [];
    if (!convId) {
      convId = `conv-${Date.now()}`;
      dispatch({ type: 'NEW_CONVERSATION', id: convId });
    }
    const urgent = screenMessage(text) !== null;
    // A normal question waits its turn; an urgent one is never held back.
    if (busy.current.has(convId) && !urgent) return;
    busy.current.add(convId);
    setPending([...busy.current]);
    dispatch({ type: 'ADD_MESSAGE', conversationId: convId, message: createMessage('user', text) });

    try {
      const { demoMode, apiKey, aiConsent } = current.settings;
      if (demoMode && !urgent) await new Promise((r) => setTimeout(r, 500));
      const { content, isEmergency } = await generateAIResponse(text, {
        // Nothing leaves the device without consent.
        demoMode: demoMode || !aiConsent,
        apiKey,
        history,
        proxy: signedIn.current ? askServer : undefined,
      });
      dispatch({ type: 'ADD_MESSAGE', conversationId: convId, message: createMessage('assistant', content, isEmergency) });
    } finally {
      busy.current.delete(convId);
      setPending([...busy.current]);
    }
  }, []);

  return (
    <AppContext.Provider value={{ state, dispatch, sendMessage, pending, sync }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
