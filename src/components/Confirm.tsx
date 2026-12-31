import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const settle = useCallback((result: boolean) => {
    const resolve = resolver.current;
    resolver.current = null;
    setOpts(null);
    if (dialogRef.current?.open) dialogRef.current.close();
    resolve?.(result);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setOpts(options);
    });
  }, []);

  useEffect(() => {
    if (opts && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [opts]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-label={opts?.title ?? 'Confirm action'}
        onCancel={(e) => { e.preventDefault(); settle(false); }}
        onClick={(e) => e.target === e.currentTarget && settle(false)}
      >
        {opts && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${opts.danger ? 'bg-c text-ct' : 'bg-v text-vt'}`}>
                  {opts.danger ? <AlertTriangle size={20} /> : <HelpCircle size={20} />}
                </span>
                <h2 className="text-base font-bold text-ink">{opts.title}</h2>
              </div>
              <button type="button" onClick={() => settle(false)} className="rounded-full p-1.5 text-mut hover:bg-bg hover:text-ink" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            {opts.message && <p className="mt-3 text-sm leading-relaxed text-mut">{opts.message}</p>}
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => settle(false)} className="btn btn-soft">
                {opts.cancelText ?? 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => settle(true)}
                className={`btn ${opts.danger ? 'btn-danger' : 'btn-primary'}`}
              >
                {opts.confirmText ?? 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}
