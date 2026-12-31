import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate, toISODate } from '../utils/date';

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function useClickOutside(ref: React.RefObject<HTMLElement | null>, active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [ref, active, onClose]);
}

export function Select({
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  ariaLabel,
  id,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useClickOutside(wrapRef, open, () => setOpen(false));

  const move = (dir: 1 | -1) => {
    const idx = options.indexOf(value);
    const next = options[(idx + dir + options.length) % options.length];
    if (next) onChange(next);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); open ? move(1) : setOpen(true); }
          if (e.key === 'ArrowUp') { e.preventDefault(); open ? move(-1) : setOpen(true); }
        }}
        className={`field flex items-center justify-between gap-2 text-left cursor-pointer ${open ? '!border-violet-600 shadow-[0_0_0_3px_rgb(124_58_237/.12)]' : ''}`}
      >
        <span className={`truncate ${value ? 'text-ink' : 'text-mut'}`}>{value || placeholder}</span>
        <ChevronDown size={16} className={`shrink-0 text-mut transition-transform ${open ? 'rotate-180 text-vt' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          className="cc-menu-pop absolute left-0 right-0 top-full z-50 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-[0_14px_34px_-8px_rgb(23_21_59/.18)]"
        >
          {options.map((opt) => {
            const selected = opt === value;
            return (
              <li key={opt} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => { onChange(opt); setOpen(false); }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    selected ? 'bg-v font-semibold text-vt' : 'text-ink hover:bg-bg'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {selected && <Check size={15} className="shrink-0 text-vt" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function parseLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date();
}

export function DatePicker({
  value,
  onChange,
  min,
  placeholder = 'Pick a date',
  ariaLabel,
  id,
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const todayIso = toISODate();
  const baseDate = value ? parseLocal(value) : min ? parseLocal(min) : new Date();
  const [view, setView] = useState({ year: baseDate.getFullYear(), month: baseDate.getMonth() });
  useClickOutside(wrapRef, open, () => setOpen(false));

  const toggle = () => {
    if (!open) {
      const target = value ? parseLocal(value) : min ? parseLocal(min) : new Date();
      setView({ year: target.getFullYear(), month: target.getMonth() });
    }
    setOpen((o) => !o);
  };

  const first = new Date(view.year, view.month, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const monthLabel = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const shiftMonth = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };

  const cells: (number | null)[] = [
    ...Array.from({ length: startPad }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const pick = (day: number) => {
    const iso = toISODate(new Date(view.year, view.month, day));
    if (min && iso < min) return;
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className={`field flex items-center justify-between gap-2 text-left cursor-pointer ${open ? '!border-violet-600 shadow-[0_0_0_3px_rgb(124_58_237/.12)]' : ''}`}
      >
        <span className={`truncate ${value ? 'text-ink' : 'text-mut'}`}>
          {value ? formatDate(value, { day: 'numeric', month: 'short', year: 'numeric' }) : placeholder}
        </span>
        <Calendar size={16} className="shrink-0 text-mut" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a date"
          className="cc-menu-pop absolute left-0 bottom-full z-50 mb-1.5 w-[min(17.5rem,calc(100vw-3rem))] rounded-2xl border border-line bg-card p-3 shadow-[0_18px_42px_-10px_rgb(23_21_59/.22)]"
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-full text-mut hover:bg-v hover:text-vt">
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-bold text-ink">{monthLabel}</span>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-full text-mut hover:bg-v hover:text-vt">
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-mut">
            {DAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
          </div>

          <div className="mt-0.5 grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (!day) return <span key={`e-${idx}`} />;
              const iso = toISODate(new Date(view.year, view.month, day));
              const disabled = Boolean(min && iso < min);
              const selected = iso === value;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(day)}
                  className={`grid h-8 w-full place-items-center rounded-xl text-xs font-semibold transition ${
                    selected
                      ? 'grad shadow-sm'
                      : disabled
                        ? 'cursor-not-allowed text-mut/35'
                        : isToday
                          ? 'bg-v text-vt'
                          : 'text-ink hover:bg-bg'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false); }}
              className="rounded-full px-3 py-1 text-xs font-semibold text-mut hover:bg-bg hover:text-ink"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={Boolean(min && todayIso < min)}
              onClick={() => { onChange(todayIso); setOpen(false); }}
              className="rounded-full px-3 py-1 text-xs font-semibold text-vt hover:bg-v disabled:opacity-40"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
