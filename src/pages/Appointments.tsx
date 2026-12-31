import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PageHeader, Modal } from '../components/ui';
import { DatePicker, Select } from '../components/Controls';
import { useConfirm } from '../components/Confirm';
import { formatDate, isPast, toISODate } from '../utils/date';
import { useApp } from '../context/AppContext';
import { SPECIALTIES, DEMO_PROVIDERS, TIME_SLOTS } from '../data/seed';
import type { Appointment } from '../types';

export function Appointments() {
  const { state, dispatch } = useApp();
  const confirmDialog = useConfirm();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    purpose: '',
    specialty: SPECIALTIES[0],
    provider: DEMO_PROVIDERS[SPECIALTIES[0]][0],
    date: '',
    time: TIME_SLOTS[0],
    notes: '',
  });

  const rank = { upcoming: 0, completed: 1, cancelled: 2 };
  const filtered = state.appointments
    .filter((a) => filter === 'all' || a.status === filter)
    .sort((a, b) => {
      const order = `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
      return rank[a.status] - rank[b.status] || (a.status === 'upcoming' ? order : -order);
    });

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({
      purpose: '',
      specialty: SPECIALTIES[0],
      provider: DEMO_PROVIDERS[SPECIALTIES[0]][0],
      date: '',
      time: TIME_SLOTS[0],
      notes: '',
    });
    setShowForm(true);
  };

  const openEdit = (apt: Appointment) => {
    setEditing(apt);
    setFormError('');
    setForm({
      purpose: apt.purpose,
      specialty: apt.specialty,
      provider: apt.provider,
      date: apt.date,
      time: apt.time,
      notes: apt.notes,
    });
    setShowForm(true);
  };

  const handleSpecialtyChange = (spec: string) => {
    setForm((f) => ({
      ...f,
      specialty: spec,
      provider: DEMO_PROVIDERS[spec][0],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.purpose.trim() || !form.date) {
      setFormError('Please fill in purpose and date.');
      return;
    }
    if (!form.purpose.trim()) {
      setFormError('Please enter a purpose.');
      return;
    }
    if (isPast(form.date, form.time)) {
      setFormError('Please select a future date and time.');
      return;
    }
    // Prevent duplicate slot
    const conflict = state.appointments.find(
      (a) =>
        a.status === 'upcoming' &&
        a.date === form.date &&
        a.time === form.time &&
        a.provider === form.provider &&
        a.id !== editing?.id
    );
    if (conflict) {
      setFormError('That demo time slot is already booked for this provider.');
      return;
    }

    if (editing) {
      dispatch({
        type: 'UPDATE_APPOINTMENT',
        appointment: {
          ...editing,
          ...form,
          status: 'upcoming',
        },
      });
    } else {
      dispatch({
        type: 'ADD_APPOINTMENT',
        appointment: {
          id: `apt-${Date.now()}`,
          ...form,
          purpose: form.purpose.trim(),
          status: 'upcoming',
          createdAt: new Date().toISOString(),
        },
      });
    }
    setShowForm(false);
  };

  const cancelApt = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Cancel visit?',
      message: 'This demo appointment will be marked as cancelled.',
      confirmText: 'Cancel visit',
      cancelText: 'Keep',
      danger: true,
    });
    if (ok) dispatch({ type: 'CANCEL_APPOINTMENT', id });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Your visits"
        subtitle="Demo bookings only."
        action={<button onClick={openCreate} className="btn bg-white text-violet-800"><Plus size={18} /> Book a visit</button>}
      />

      <div className="flex flex-wrap gap-2">
        {(['all', 'upcoming', 'completed', 'cancelled'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className="chip capitalize">{f}</button>
        ))}
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {filtered.length === 0 && (
          <li className="card col-span-full p-8 text-center text-sm text-mut">No {filter === 'all' ? '' : filter} demo appointments found.</li>
        )}
        {filtered.map((apt) => (
          <li key={apt.id} className="card flex overflow-hidden">
            <div className={`flex w-20 shrink-0 flex-col items-center justify-center p-2.5 sm:w-24 sm:p-3 ${apt.status === 'upcoming' ? 'grad-coral' : apt.status === 'completed' ? 'bg-m text-mt' : 'bg-bg text-mut'}`}>
              <span className="text-3xl font-bold sm:text-4xl">{apt.date.slice(8)}</span>
              <span className="text-[11px] font-semibold sm:text-xs">{formatDate(apt.date, { month: 'short', year: 'numeric' })}</span>
              <span className="mt-1 text-[11px] sm:text-xs">{apt.time}</span>
            </div>
            <div className="min-w-0 flex-1 p-4">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${apt.status === 'upcoming' ? 'bg-v text-vt' : apt.status === 'completed' ? 'bg-m text-mt' : 'bg-bg text-mut'}`}>{apt.status}</span>
              <h2 className="mt-2 font-bold break-words">{apt.purpose}</h2>
              <p className="text-sm text-mut">{apt.provider} · {apt.specialty}</p>
              {apt.notes && <p className="mt-1 text-sm text-mut break-words">{apt.notes}</p>}
              {apt.status === 'upcoming' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => openEdit(apt)} className="btn btn-soft">Reschedule</button>
                  <button onClick={() => cancelApt(apt.id)} className="btn btn-danger">Cancel</button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      {showForm && (
        <Modal title={editing ? 'Reschedule visit' : 'Book a visit'} onClose={() => setShowForm(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && <p role="alert" className="rounded-2xl bg-c p-3 text-sm font-semibold text-ct">{formError}</p>}
            <label className="block text-sm font-semibold">Purpose *
              <input required maxLength={500} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="field mt-1" placeholder="e.g. Annual check-up" />
            </label>
            <div className="space-y-1">
              <span className="block text-sm font-semibold">Specialty</span>
              <Select ariaLabel="Specialty" value={form.specialty} options={SPECIALTIES} onChange={handleSpecialtyChange} />
            </div>
            <div className="space-y-1">
              <span className="block text-sm font-semibold">Provider</span>
              <Select ariaLabel="Provider" value={form.provider} options={DEMO_PROVIDERS[form.specialty] ?? []} onChange={(p) => setForm({ ...form, provider: p })} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="block text-sm font-semibold">Date *</span>
                <DatePicker ariaLabel="Date" value={form.date} min={toISODate()} onChange={(d) => setForm({ ...form, date: d })} />
              </div>
              <div className="space-y-1">
                <span className="block text-sm font-semibold">Time</span>
                <Select ariaLabel="Time" value={form.time} options={TIME_SLOTS} onChange={(t) => setForm({ ...form, time: t })} />
              </div>
            </div>
            <label className="block text-sm font-semibold">Notes (optional)
              <textarea maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="field mt-1" placeholder="Anything to remember" />
            </label>
            <button type="submit" className="btn btn-primary w-full">{editing ? 'Save changes' : 'Book demo visit'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
