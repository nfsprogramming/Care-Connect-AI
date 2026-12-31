import { useState } from 'react';
import { Trash2, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, Sparkles, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, EmergencyNote } from '../components/ui';
import { useConfirm } from '../components/Confirm';
import { useApp } from '../context/AppContext';
import { detectAIProvider, verifyAIKey } from '../utils/aiProviders';

export function Settings() {
  const { state, dispatch, sync } = useApp();
  const confirmDialog = useConfirm();
  const [email, setEmail] = useState('');
  const [accountMessage, setAccountMessage] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const detected = detectAIProvider(state.settings.apiKey);

  const flash = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const handleReset = async () => {
    const ok = await confirmDialog({
      title: 'Reset demo data?',
      message: 'Restores sample visits and chats. Clears saved articles and checklist.',
      confirmText: 'Reset',
      danger: true,
    });
    if (!ok) return;
    dispatch({ type: 'RESET' });
    flash('Demo data reset.');
  };

  const handleClearHistory = async () => {
    const ok = await confirmDialog({
      title: 'Clear all chats?',
      message: 'All saved conversations will be removed.',
      confirmText: 'Clear chats',
      danger: true,
    });
    if (!ok) return;
    dispatch({ type: 'CLEAR_HISTORY' });
    flash('Chat history cleared.');
  };

  const testApiKey = async () => {
    const key = (state.settings.apiKey ?? '').trim();
    if (!key) {
      setTestResult({ ok: false, text: 'Paste an API key first.' });
      return;
    }
    setTestingKey(true);
    setTestResult(null);
    try {
      const prov = await verifyAIKey(key);
      setTestResult({ ok: true, text: `Connected to ${prov.label} (${prov.model}).` });
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : 'Key check failed.' });
    }
    setTestingKey(false);
  };

  const update = (settings: Partial<typeof state.settings>) => dispatch({ type: 'UPDATE_SETTINGS', settings });
  const row = 'flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold';

  const submitSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMessage('Sending…');
    try {
      await sync.signIn(email.trim());
      setAccountMessage('Check your email for the sign-in link.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Could not send link.');
    }
  };

  const removeAccount = async () => {
    const ok = await confirmDialog({
      title: 'Delete account?',
      message: 'Permanently removes your account and all synced data.',
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await sync.deleteAccount();
      setAccountMessage('Account deleted.');
    } catch {
      setAccountMessage('Could not delete account. Try again.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle="AI engine, profile, and data." />
      {statusBanner && <p role="status" className="rounded-2xl bg-m p-3 text-sm font-semibold text-mt">{statusBanner}</p>}

      {sync.status !== 'off' && (
        <section className="card space-y-3 p-5">
          <h2 className="font-bold">Account</h2>
          {sync.user ? (
            <>
              <p className="text-sm text-mut">
                {sync.user.email} ·{' '}
                <span role="status">{sync.status === 'syncing' ? 'Saving…' : sync.status === 'error' ? 'Offline' : 'Saved'}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void sync.signOut()} className="btn btn-soft">Sign out</button>
                <button onClick={() => void removeAccount()} className="btn btn-danger">Delete account</button>
              </div>
            </>
          ) : (
            <form onSubmit={submitSignIn} className="flex flex-col gap-2 sm:flex-row">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email for sign-in" placeholder="you@example.com" className="field" />
              <button type="submit" className="btn btn-primary shrink-0">Send sign-in link</button>
            </form>
          )}
          <p className="text-xs text-mut">Syncs visits, chats, and checklist. <Link to="/privacy" className="font-bold text-vt underline">Privacy</Link></p>
          {accountMessage && <p role="status" className="text-sm font-semibold text-vt">{accountMessage}</p>}
        </section>
      )}

      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">AI Engine</h2>
          {detected && (
            <span className="max-w-full break-words rounded-full bg-v px-3 py-1 text-xs font-semibold text-vt">
              {detected.label} · {detected.model}
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => { update({ demoMode: true }); flash('Demo mode active.'); }}
            aria-pressed={state.settings.demoMode}
            className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
              state.settings.demoMode ? 'border-violet-600 bg-v/60' : 'border-line bg-card hover:bg-bg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-ink">
                <FlaskConical size={16} className={state.settings.demoMode ? 'text-vt' : 'text-mut'} /> Demo mode
              </span>
              {state.settings.demoMode && <span className="h-2.5 w-2.5 rounded-full bg-violet-600" />}
            </div>
            <p className="mt-1 text-xs text-mut">Offline answers. No API key needed.</p>
          </button>

          <button
            type="button"
            onClick={() => { update({ demoMode: false }); flash('Live AI active.'); }}
            aria-pressed={!state.settings.demoMode}
            className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
              !state.settings.demoMode ? 'border-violet-600 bg-v/60' : 'border-line bg-card hover:bg-bg'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-ink">
                <Sparkles size={16} className={!state.settings.demoMode ? 'text-vt' : 'text-mut'} /> Live AI (Unified key)
              </span>
              {!state.settings.demoMode && <span className="h-2.5 w-2.5 rounded-full bg-violet-600" />}
            </div>
            <p className="mt-1 text-xs text-mut">Auto-detects NVIDIA, Gemini, Claude, or OpenAI.</p>
          </button>
        </div>

        <div className="space-y-3 rounded-2xl bg-bg p-3.5 sm:p-4">
          <label className="block text-sm font-semibold" htmlFor="api-key">Unified API key</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                id="api-key"
                type={showApiKey ? 'text' : 'password'}
                autoComplete="off"
                value={state.settings.apiKey ?? ''}
                onChange={(e) => { setTestResult(null); update({ apiKey: e.target.value }); }}
                placeholder="nvapi-… / AIza… / sk-ant-… / sk-…"
                className="field !pr-11 font-mono text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-mut hover:text-ink"
              >
                {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => void testApiKey()}
              disabled={testingKey || !state.settings.apiKey?.trim()}
              className="btn btn-soft shrink-0"
            >
              {testingKey ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              {testingKey ? 'Testing…' : 'Test key'}
            </button>
            {state.settings.apiKey && (
              <button
                type="button"
                onClick={() => { update({ apiKey: '', demoMode: true }); setTestResult(null); flash('API key removed.'); }}
                className="btn btn-danger shrink-0"
              >
                Clear key
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] text-mut">
            <span className="rounded-full bg-card px-2.5 py-1 border border-line">NVIDIA: <strong className="text-ink">nemotron-3.5-super-vl-120b</strong></span>
            <span className="rounded-full bg-card px-2.5 py-1 border border-line">Gemini: <strong className="text-ink">gemini-3.8-flash</strong></span>
            <span className="rounded-full bg-card px-2.5 py-1 border border-line">Claude: <strong className="text-ink">claude-sonnet-5-6</strong></span>
            <span className="rounded-full bg-card px-2.5 py-1 border border-line">OpenAI: <strong className="text-ink">gpt-6-luna</strong></span>
          </div>

          {testResult && (
            <p role="status" className={`flex items-center gap-1.5 text-xs font-semibold ${testResult.ok ? 'text-mt' : 'text-ct'}`}>
              {testResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              {testResult.text}
            </p>
          )}
          <p className="text-xs text-mut">Kept only for this tab. NVIDIA uses the built-in <code>/api/nvidia</code> proxy.</p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="font-bold">Profile</h2>
          <label className="block text-sm font-semibold">Name
            <input maxLength={200} value={state.profile.name} onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', profile: { name: e.target.value } })} className="field mt-1" />
          </label>
          <label className="block text-sm font-semibold">Email
            <input type="email" maxLength={320} value={state.profile.email} onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', profile: { email: e.target.value } })} className="field mt-1" />
          </label>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="font-bold">Accessibility &amp; Data</h2>
          <label className={row}>Larger text
            <input type="checkbox" className="h-5 w-5 accent-violet-600" checked={state.settings.fontSize === 'large'} onChange={(e) => update({ fontSize: e.target.checked ? 'large' : 'normal' })} />
          </label>
          <label className={row}>Reduce motion
            <input type="checkbox" className="h-5 w-5 accent-violet-600" checked={state.settings.reducedMotion} onChange={(e) => update({ reducedMotion: e.target.checked })} />
          </label>
          <label className={row}>Allow Live AI messages
            <input type="checkbox" className="h-5 w-5 accent-violet-600" checked={state.settings.aiConsent} onChange={(e) => update({ aiConsent: e.target.checked })} />
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={() => void handleClearHistory()} className="btn btn-soft flex-1">Clear chats</button>
            {!sync.user && <button onClick={() => void handleReset()} className="btn btn-danger flex-1"><Trash2 size={16} /> Reset data</button>}
          </div>
        </section>
      </div>

      <EmergencyNote />
    </div>
  );
}
