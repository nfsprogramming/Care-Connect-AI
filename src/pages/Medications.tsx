import { useState } from 'react';
import { Search, Pill } from 'lucide-react';
import { MEDICATIONS } from '../data/medications';
import type { Medication } from '../types';
import { PageHeader, Modal, EmergencyNote } from '../components/ui';

const TONES = ['bg-v text-vt', 'bg-c text-ct', 'bg-m text-mt', 'bg-a text-at'];

export function Medications() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Medication | null>(null);
  const q = query.trim().toLowerCase();
  const filtered = MEDICATIONS.filter((m) => !q || `${m.name} ${m.category}`.toLowerCase().includes(q));

  return (
    <div className="space-y-4">
      <PageHeader title="Medicines" subtitle="Basic safety notes. Ask a pharmacist before taking anything new." />
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-mut" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search medications" placeholder="Search medications" className="field !pl-11" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.length === 0 && <p className="card col-span-full p-8 text-center text-sm text-mut">No medications match your search.</p>}
        {filtered.map((med, i) => (
          <button key={med.id} onClick={() => setSelected(med)} className="card p-5 text-left transition-transform hover:-translate-y-1">
            <span className={`${TONES[i % TONES.length]} grid h-12 w-12 place-items-center rounded-2xl`}><Pill size={24} /></span>
            <span className="mt-3 block text-xs font-bold text-vt">{med.category}</span>
            <span className="block font-bold">{med.name}</span>
            <span className="mt-1 line-clamp-3 text-sm text-mut">{med.commonUses}</span>
          </button>
        ))}
      </div>

      <EmergencyNote />

      {selected && (
        <Modal title={selected.name} onClose={() => setSelected(null)}>
          <div className="space-y-4 text-sm leading-relaxed">
            <div><h3 className="font-bold">Common educational uses</h3><p className="text-mut">{selected.commonUses}</p></div>
            <div className="rounded-2xl bg-a p-4 text-at"><h3 className="font-bold">General precautions</h3><p>{selected.generalPrecautions}</p></div>
            <div className="rounded-2xl bg-v p-4">
              <h3 className="font-bold text-vt">Questions to ask your pharmacist</h3>
              <ol className="mt-1 list-decimal space-y-1 pl-5">{selected.questionsForPharmacist.map((question) => <li key={question}>{question}</li>)}</ol>
            </div>
            <p className="text-xs text-mut">{selected.source}</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
