import { useEffect, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Trash2,
  AlertTriangle,
  Loader2,
  History,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { screenMessage } from '../utils/chatEngine';
import { detectAIProvider } from '../utils/aiProviders';
import { Modal } from '../components/ui';
import { useConfirm } from '../components/Confirm';
import { ModeSwitch, ProviderKeyModal } from '../components/ModeSwitch';

const SUGGESTIONS = [
  'Cold or flu?',
  'Explain blood pressure',
  'What is dehydration?',
  'Doctor visit tips',
  'Questions for a pharmacist',
  'How do I book a visit?',
];

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('* ') && part.length > 2) {
      return <em key={i} className="italic">{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={i} className="rounded bg-v/70 px-1 py-0.5 font-mono text-[0.85em] text-vt">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />;
        }
        if (/^-{3,}$/.test(trimmed)) {
          return <hr key={idx} className="my-2 border-line" />;
        }
        const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
        if (headingMatch) {
          return (
            <div key={idx} className="pt-1.5 font-bold text-ink text-sm sm:text-base">
              {renderInlineMarkdown(headingMatch[1])}
            </div>
          );
        }
        if (/^\*\*[^*]+\*\*$/.test(trimmed)) {
          return (
            <div key={idx} className="pt-1.5 font-bold text-ink text-sm sm:text-base">
              {trimmed.slice(2, -2)}
            </div>
          );
        }
        const bulletMatch = trimmed.match(/^(?:[•\-*]|\u2022)\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-0.5 select-none font-bold text-vt" aria-hidden="true">•</span>
              <span className="min-w-0 flex-1">{renderInlineMarkdown(bulletMatch[1])}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-0.5 select-none text-xs font-semibold text-vt">{numMatch[1]}.</span>
              <span className="min-w-0 flex-1">{renderInlineMarkdown(numMatch[2])}</span>
            </div>
          );
        }
        if (trimmed.startsWith('*') && trimmed.endsWith('*') && !trimmed.startsWith('* ') && !trimmed.startsWith('**') && trimmed.length > 2) {
          return (
            <div key={idx} className="pt-1.5 text-xs italic text-mut">
              {trimmed.slice(1, -1)}
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(trimmed)}</p>;
      })}
    </div>
  );
}

export function Chat() {
  const { state, dispatch, sendMessage, pending, sync } = useApp();
  const confirmDialog = useConfirm();
  const [input, setInput] = useState('');
  const [showList, setShowList] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = state.conversations.find((c) => c.id === state.activeConversationId);
  const waiting = !!active && pending.includes(active.id);
  const { demoMode, apiKey, aiConsent } = state.settings;
  const provider = detectAIProvider(apiKey);
  const canUseLive = !!provider || !!sync.user;
  const needsConsent = !demoMode && !aiConsent;
  const conversations = [...state.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.id, active?.messages, waiting]);

  const send = (text: string) => {
    const value = text.trim();
    // Urgent messages go through even while a reply is pending.
    if (!value || ((waiting || needsConsent) && !screenMessage(value))) return;
    setInput('');
    void sendMessage(value);
    inputRef.current?.focus();
  };

  const newChat = () => {
    dispatch({ type: 'NEW_CONVERSATION' });
    setShowList(false);
  };

  const list = (
    <div className="space-y-1">
      <button onClick={newChat} className="btn btn-primary mb-2 w-full"><Plus size={16} /> New chat</button>
      {conversations.length === 0 && <p className="p-2 text-xs text-mut">No conversations yet.</p>}
      {conversations.map((c) => (
        <div key={c.id} className={`flex items-center gap-1 rounded-2xl px-3 py-2 text-sm ${c.id === active?.id ? 'bg-v font-semibold text-vt' : 'text-mut hover:bg-v/50'}`}>
          <button onClick={() => { dispatch({ type: 'SET_ACTIVE_CONVERSATION', id: c.id }); setShowList(false); }} className="min-w-0 flex-1 truncate text-left">
            {c.title || 'Untitled'}
          </button>
          <button
            onClick={async () => {
              const ok = await confirmDialog({
                title: 'Delete chat?',
                message: 'This conversation will be removed.',
                confirmText: 'Delete',
                danger: true,
              });
              if (ok) dispatch({ type: 'DELETE_CONVERSATION', id: c.id });
            }}
            className="rounded-full p-1 hover:text-ct"
            aria-label={`Delete ${c.title || 'conversation'}`}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-10.25rem)] min-h-[24rem] gap-3 sm:gap-4 lg:h-[calc(100dvh-7rem)]">
      <aside className="card hidden w-64 shrink-0 overflow-y-auto p-3 md:block" aria-label="Conversations">{list}</aside>
      {showList && <Modal title="Conversations" onClose={() => setShowList(false)}>{list}</Modal>}
      <ProviderKeyModal open={keyModalOpen} onClose={() => setKeyModalOpen(false)} />

      <section className="card flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="grad flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold sm:text-base">{state.settings.assistantName}</h1>
              <p className="truncate text-[11px] text-violet-100">
                {demoMode ? 'Offline demo answers' : provider ? provider.label : sync.user ? 'Account AI' : 'No key set'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 sm:hidden">
              <button onClick={() => setShowList(true)} className="rounded-full p-2 hover:bg-white/20" aria-label="View conversations"><History size={18} /></button>
              <button onClick={newChat} className="rounded-full p-2 hover:bg-white/20" aria-label="New chat"><Plus size={18} /></button>
              {active && active.messages.length > 0 && (
                <button
                  onClick={async () => {
                    const ok = await confirmDialog({
                      title: 'Clear messages?',
                      message: 'All messages in this chat will be removed.',
                      confirmText: 'Clear',
                      danger: true,
                    });
                    if (ok) dispatch({ type: 'CLEAR_CONVERSATION', id: active.id });
                  }}
                  className="rounded-full p-2 hover:bg-white/20"
                  aria-label="Clear conversation"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <ModeSwitch onHeader onRequireKey={() => setKeyModalOpen(true)} />
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <button onClick={() => setShowList(true)} className="rounded-full p-2 hover:bg-white/20 md:hidden" aria-label="View conversations"><History size={18} /></button>
              <button onClick={newChat} className="rounded-full p-2 hover:bg-white/20" aria-label="New chat"><Plus size={18} /></button>
              {active && active.messages.length > 0 && (
                <button
                  onClick={async () => {
                    const ok = await confirmDialog({
                      title: 'Clear messages?',
                      message: 'All messages in this chat will be removed.',
                      confirmText: 'Clear',
                      danger: true,
                    });
                    if (ok) dispatch({ type: 'CLEAR_CONVERSATION', id: active.id });
                  }}
                  className="rounded-full p-2 hover:bg-white/20"
                  aria-label="Clear conversation"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          </div>
        </div>

        {needsConsent && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-a px-3.5 py-2.5 text-xs text-at sm:px-4">
            <p>Live AI sends messages to your AI provider. Skip names and IDs. <Link to="/privacy" className="font-bold underline">Privacy</Link></p>
            <button onClick={() => dispatch({ type: 'UPDATE_SETTINGS', settings: { aiConsent: true } })} className="btn btn-primary !py-1.5">Allow</button>
          </div>
        )}
        {!demoMode && aiConsent && !canUseLive && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-a px-3.5 py-2 text-xs text-at sm:px-4">
            <span>Add an API key to use Live AI.</span>
            <button onClick={() => setKeyModalOpen(true)} className="font-bold underline">Add key</button>
          </div>
        )}

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-4" role="log" aria-live="polite">
          {(!active || active.messages.length === 0) && (
            <div className="flex min-h-full flex-col items-center justify-center px-2 text-center">
              <div className="grad mb-3 grid h-14 w-14 place-items-center rounded-3xl sm:h-16 sm:w-16"><Sparkles size={26} /></div>
              <h2 className="text-base font-bold sm:text-lg">How can I help?</h2>
              <p className="mt-1 max-w-md text-xs text-mut sm:text-sm">Health info and visit prep. Not a diagnosis.</p>
              <div className="mt-4 flex max-w-xl flex-wrap justify-center gap-2 sm:mt-5">
                {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)} className="chip !px-3 !py-1.5 text-left text-xs sm:!px-3.5 sm:!py-2 sm:text-[13px]">{s}</button>)}
              </div>
            </div>
          )}
          {active?.messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-3xl px-3.5 py-2.5 text-sm leading-relaxed break-words sm:max-w-[75%] sm:px-4 sm:py-3 ${
                msg.role === 'user' ? 'grad rounded-br-md whitespace-pre-wrap' : msg.isEmergency ? 'rounded-bl-md border-2 border-red-500 bg-c' : 'rounded-bl-md bg-bg'
              }`}>
                {msg.isEmergency && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-ct"><AlertTriangle size={16} /> Urgent: get help now</span>
                    <span className="flex gap-2">
                      <a href="tel:112" className="btn bg-[#c81e3a] !py-1.5 text-white">Call 112</a>
                      {msg.content.includes('14416') && <a href="tel:14416" className="btn bg-[#6d28d9] !py-1.5 text-white">Call 14416</a>}
                    </span>
                  </div>
                )}
                {msg.role === 'user' ? msg.content : <FormattedMessage content={msg.content} />}
              </div>
            </div>
          ))}
          {waiting && (
            <div className="flex w-fit items-center gap-2 rounded-3xl bg-bg px-4 py-3 text-sm text-mut"><Loader2 size={16} className="animate-spin" /> Thinking…</div>
          )}
        </div>

        <p className="border-t border-line px-4 py-1.5 text-[11px] text-mut">Info only, not a diagnosis. Emergency: 112.</p>
        <div className="flex items-end gap-2 p-2.5 sm:p-3">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            aria-label="Your message"
            maxLength={4000}
            placeholder="Ask a health question"
            rows={1}
            className="field max-h-32 resize-none"
          />
          <button onClick={() => send(input)} disabled={!input.trim()} className="btn btn-primary h-10 w-10 shrink-0 !p-0 sm:h-11 sm:w-11" aria-label="Send message"><Send size={17} /></button>
        </div>
      </section>
    </div>
  );
}
