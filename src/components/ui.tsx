import { useEffect, useRef, type ReactNode } from 'react';
import { X, PhoneCall } from 'lucide-react';

/** Gradient banner that heads every screen. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="grad relative overflow-hidden rounded-3xl p-5 sm:p-8 print:hidden">
      <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-16 h-56 w-56">
        <circle cx="100" cy="100" r="100" fill="#fff" opacity=".08" />
        <circle cx="100" cy="100" r="66" fill="#fff" opacity=".1" />
        <circle cx="100" cy="100" r="32" fill="#5eead4" opacity=".75" />
      </svg>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-xl text-sm text-violet-100">{subtitle}</p>
        </div>
        {action}
      </div>
    </header>
  );
}

/** Native dialog: Escape to close and focus containment come from the browser. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5 sm:py-4">
        <h2 className="font-bold">{title}</h2>
        <button onClick={onClose} className="rounded-full p-2 hover:bg-v" aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </dialog>
  );
}

export function EmergencyNote() {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-c px-4 py-3 text-sm text-ct">
      <PhoneCall size={18} className="shrink-0" />
      <p>
        Info only, not a diagnosis. Emergency: call{' '}
        <a href="tel:112" className="font-bold underline">112</a>.
      </p>
    </div>
  );
}
