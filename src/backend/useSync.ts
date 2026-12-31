import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState } from '../types';
import { backendEnabled } from './config';
import { apply, getSupabase, pull } from './client';
import { applyOps, diffData, emptyData, hasData, rebase, withoutSeed, type Data } from './sync';

const OWNER = 'careconnect-owner';
const BASELINE = 'careconnect-baseline';

export type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'synced' | 'error';

const REJECTED = 'One item could not be saved to your account and was removed. Check its length and required fields.';

const pick = (s: AppState): Data => ({
  profile: s.profile, conversations: s.conversations, appointments: s.appointments,
  checklist: s.checklist, savedArticleIds: s.savedArticleIds,
});

export function useSync(state: AppState, replace: (data: Data | null) => void, confirmUnsentSignOut?: () => Promise<boolean>) {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [status, setStatus] = useState<SyncStatus>(backendEnabled ? 'signed-out' : 'off');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const latest = useRef(state);
  latest.current = state;
  const baseline = useRef<Data | null>(null);
  const queue = useRef(Promise.resolve());

  const remember = (userId: string, data: Data) => {
    baseline.current = data;
    localStorage.setItem(OWNER, userId);
    localStorage.setItem(BASELINE, JSON.stringify(data));
  };

  useEffect(() => {
    if (!backendEnabled) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void getSupabase().then((db) => {
      if (cancelled) return;
      const { data } = db.auth.onAuthStateChange((event, session) => {
        const u = session?.user;
        setUser((prev) => (prev?.id === u?.id ? prev : u ? { id: u.id, email: u.email ?? '' } : null));
        if (event === 'SIGNED_OUT') {
          // Shared devices: nothing from this account stays behind.
          baseline.current = null;
          localStorage.removeItem(OWNER);
          localStorage.removeItem(BASELINE);
          replace(null);
          setStatus('signed-out');
        }
      });
      stop = () => data.subscription.unsubscribe();
    });
    const online = () => setRetry((n) => n + 1);
    addEventListener('online', online);
    return () => {
      cancelled = true;
      stop?.();
      removeEventListener('online', online);
    };
  }, [replace]);

  // First load for a signed-in user.
  useEffect(() => {
    if (!user) return;
    baseline.current = null;
    queue.current = queue.current.then(async () => {
      setStatus('syncing');
      try {
        const owner = localStorage.getItem(OWNER);
        let slotTaken = false;
        let rejected = false;
        const stored = localStorage.getItem(BASELINE);
        if (owner === user.id && stored) {
          let parsed: Data | null = null;
          try {
            parsed = JSON.parse(stored) as Data;
          } catch {
            localStorage.removeItem(BASELINE);
          }
          if (parsed) {
            // Send edits made while offline or just before the tab closed.
            ({ slotTaken, rejected } = await applyOps(diffData(parsed, pick(latest.current), user.id), apply));
          }
        }
        let before = pick(latest.current);
        let data = await pull();
        if (!hasData(data) && !owner) {
          const local = withoutSeed(pick(latest.current));
          const result = await applyOps(diffData(emptyData(), local, user.id), apply);
          slotTaken ||= result.slotTaken;
          rejected ||= result.rejected;
          before = pick(latest.current);
          data = await pull();
        }
        if (!data.profile.name) data.profile = { name: user.email.split('@')[0], email: user.email };
        remember(user.id, data);
        // The baseline stays the server copy, so these edits are pushed next.
        replace(rebase(data, before, pick(latest.current), user.id));
        setNotice(slotTaken ? 'A time slot was already taken, so that booking was not saved.' : rejected ? REJECTED : '');
        setStatus('synced');
      } catch {
        setStatus('error');
      }
    });
  }, [user, replace, retry]);

  // Retry after a failure, including a failed first load, without waiting for an edit.
  useEffect(() => {
    if (status !== 'error') return;
    const timer = setTimeout(() => setRetry((n) => n + 1), 15_000);
    return () => clearTimeout(timer);
  }, [status]);

  // Push later edits.
  useEffect(() => {
    if (!user || !baseline.current) return;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        const before = baseline.current;
        if (!before) return;
        const next = pick(latest.current);
        const ops = diffData(before, next, user.id);
        if (!ops.length) return;
        setStatus('syncing');
        try {
          const { slotTaken, rejected } = await applyOps(ops, apply);
          if (slotTaken || rejected) {
            const data = await pull();
            remember(user.id, data);
            replace(rebase(data, next, pick(latest.current), user.id));
            setNotice(slotTaken ? 'That time slot was just taken, so the booking was not saved.' : REJECTED);
          } else {
            remember(user.id, next);
          }
          setStatus('synced');
        } catch {
          setStatus('error'); // The baseline is kept, so the next attempt resends.
        }
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [state, user, replace, retry]);

  const signIn = useCallback(async (email: string) => {
    const db = await getSupabase();
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/settings` } });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    // Signing out erases local data, so send pending edits first.
    await queue.current;
    let unsent = !baseline.current;
    if (user && baseline.current) {
      try {
        await applyOps(diffData(baseline.current, pick(latest.current), user.id), apply);
      } catch {
        unsent = true;
      }
    }
    if (unsent && !(await (confirmUnsentSignOut ? confirmUnsentSignOut() : Promise.resolve(true)))) return;
    baseline.current = null;
    const db = await getSupabase();
    await db.auth.signOut({ scope: 'local' });
  }, [user, confirmUnsentSignOut]);

  const deleteAccount = useCallback(async () => {
    const db = await getSupabase();
    await queue.current;
    const previous = baseline.current;
    baseline.current = null; // Stop further pushes.
    const { error } = await db.rpc('delete_my_account');
    if (error) {
      baseline.current = previous; // Keep syncing: the account still exists.
      throw new Error(error.message);
    }
    await db.auth.signOut({ scope: 'local' });
  }, []);

  return { user, status, notice, signIn, signOut, deleteAccount };
}
