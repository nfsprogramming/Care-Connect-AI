import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, FlaskConical, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { detectAIProvider } from '../utils/aiProviders';
import { useLiquidPill } from '../utils/useLiquidPill';
import { Modal } from './ui';

export function ProviderKeyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [tempKey, setTempKey] = useState(state.settings.apiKey ?? '');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTempKey(state.settings.apiKey ?? '');
      setShowKey(false);
      setError('');
    }
  }, [open, state.settings.apiKey]);

  if (!open) return null;
  const detected = detectAIProvider(tempKey);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const key = tempKey.trim();
    if (!key) {
      setError('Paste an API key or stay in Demo mode.');
      return;
    }
    if (!detectAIProvider(key)) {
      setError('Use nvapi- (NVIDIA), AIza (Gemini), sk-ant- (Claude), or sk- (OpenAI).');
      return;
    }
    dispatch({
      type: 'UPDATE_SETTINGS',
      settings: { apiKey: key, demoMode: false, aiConsent: true },
    });
    onClose();
  };

  return (
    <Modal title="Activate Live AI" onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div className="flex items-start gap-2.5 rounded-2xl bg-v p-3.5 text-xs leading-relaxed text-ink">
          <Sparkles size={16} className="mt-0.5 shrink-0 text-vt" />
          <p>
            Paste one key from <strong>NVIDIA</strong>, <strong>Gemini</strong>, <strong>Claude</strong>, or <strong>OpenAI</strong>. The model is picked automatically.
          </p>
        </div>

        <div>
          <label htmlFor="modal-ai-key" className="mb-1.5 block text-xs font-semibold text-ink">API key</label>
          <div className="relative">
            <input
              id="modal-ai-key"
              type={showKey ? 'text' : 'password'}
              value={tempKey}
              onChange={(e) => { setTempKey(e.target.value); setError(''); }}
              placeholder="nvapi-… / AIza… / sk-ant-… / sk-…"
              autoComplete="off"
              className="field !pr-11 font-mono text-xs sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-mut hover:text-ink"
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
            {detected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-m px-2.5 py-1 font-semibold text-mt">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                {detected.label} · {detected.model}
              </span>
            ) : (
              <>
                <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-mut">NVIDIA (nvapi-)</span>
                <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-mut">Gemini (AIza)</span>
                <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-mut">Claude (sk-ant-)</span>
                <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-mut">OpenAI (sk-)</span>
              </>
            )}
          </div>

          {error && <p role="alert" className="mt-2 text-xs font-semibold text-ct">{error}</p>}
          <p className="mt-2 text-[11px] text-mut">Kept only for this tab. Skip names and IDs in Live AI chats.</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => { dispatch({ type: 'UPDATE_SETTINGS', settings: { demoMode: true } }); onClose(); }}
            className="rounded-full px-3 py-2 text-xs font-semibold text-mut hover:bg-bg hover:text-ink"
          >
            Stay in Demo
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn btn-soft !py-2">Cancel</button>
            <button type="submit" className="btn btn-primary !py-2"><Check size={15} /> Save &amp; Activate</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** NexERP-style segmented Demo / Live AI switch with Construct AI gliding liquid pill. */
export function ModeSwitch({
  onRequireKey,
  onHeader = false,
  compact = false,
}: {
  onRequireKey?: () => void;
  onHeader?: boolean;
  compact?: boolean;
}) {
  const { state, dispatch, sync } = useApp();
  const [localModal, setLocalModal] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLElement | null>>({});

  const isLive = !state.settings.demoMode;
  const activeKey = isLive ? 'live' : 'demo';
  const hasKey = Boolean(detectAIProvider(state.settings.apiKey)) || Boolean(sync.user);
  const pill = useLiquidPill(wrapRef, btnRefs, activeKey, [compact]);

  const choose = (live: boolean) => {
    if (!live) {
      dispatch({ type: 'UPDATE_SETTINGS', settings: { demoMode: true } });
      return;
    }
    if (!hasKey) {
      if (onRequireKey) onRequireKey();
      else setLocalModal(true);
      return;
    }
    dispatch({ type: 'UPDATE_SETTINGS', settings: { demoMode: false } });
  };

  return (
    <>
      <div
        ref={wrapRef}
        role="group"
        aria-label="AI mode switch"
        className={`relative inline-flex shrink-0 items-center rounded-full p-0.5 text-xs font-semibold ${compact ? 'h-9' : 'h-8'} ${
          onHeader
            ? 'bg-white/20 backdrop-blur-sm'
            : 'border border-line bg-card shadow-xs'
        }`}
      >
        {pill.ready && (
          <span
            aria-hidden="true"
            className={`cc-liquid-thumb top-0.5 bottom-0.5 rounded-full shadow-sm ${
              isLive
                ? onHeader
                  ? 'bg-white'
                  : 'grad'
                : onHeader
                  ? 'bg-white'
                  : 'bg-v'
            }`}
            style={{ width: `${pill.w}px`, transform: `translateX(${pill.x}px)` }}
          />
        )}
        <button
          ref={(el) => { btnRefs.current.demo = el; }}
          type="button"
          onClick={() => choose(false)}
          aria-pressed={!isLive}
          className={`relative z-10 flex h-full items-center gap-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            compact ? 'px-2 sm:px-3' : 'px-2.5'
          } ${
            !isLive
              ? onHeader ? 'text-ink' : 'text-vt'
              : onHeader ? 'text-white/85 hover:text-white' : 'text-mut hover:text-ink'
          }`}
        >
          <FlaskConical size={12} className={!isLive ? (onHeader ? 'text-amber-500' : 'text-vt') : ''} />
          <span>Demo</span>
        </button>
        <button
          ref={(el) => { btnRefs.current.live = el; }}
          type="button"
          onClick={() => choose(true)}
          aria-pressed={isLive}
          className={`relative z-10 flex h-full items-center gap-1 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            compact ? 'px-2 sm:px-3' : 'px-2.5'
          } ${
            isLive
              ? onHeader ? 'text-vt' : 'text-white'
              : onHeader ? 'text-white/85 hover:text-white' : 'text-mut hover:text-ink'
          }`}
        >
          <Sparkles size={12} className={isLive ? (onHeader ? 'text-violet-600' : 'text-yellow-200') : ''} />
          <span>{compact ? <><span className="hidden min-[380px]:inline">Live AI</span><span className="min-[380px]:hidden">Live</span></> : 'Live AI'}</span>
        </button>
      </div>
      {!onRequireKey && <ProviderKeyModal open={localModal} onClose={() => setLocalModal(false)} />}
    </>
  );
}
