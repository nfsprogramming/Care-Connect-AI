import { ChevronDown, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { VisitChecklist } from '../types';
import { PageHeader, EmergencyNote } from '../components/ui';

export const CHECKLIST_FIELDS = [
  ['mainConcern', 'Main concern'],
  ['symptomOnset', 'Symptom onset and duration'],
  ['changesOverTime', 'Relevant changes over time'],
  ['currentMedications', 'Current medications to discuss'],
  ['knownAllergies', 'Known allergies to mention'],
  ['questionsForClinician', 'Questions for the clinician'],
] as const;

type Key = (typeof CHECKLIST_FIELDS)[number][0];

const FAQS = [
  {
    q: 'How do I prepare for a doctor visit?',
    a: 'Note your main concern, when it started, current medicines, allergies, and questions. Fill out the checklist above and print it.',
  },
  {
    q: 'What should I bring?',
    a: 'ID, insurance card (if needed), medicine and allergy list, recent lab reports, and your written questions.',
  },
  {
    q: 'How do I describe symptoms clearly?',
    a: 'Share where it hurts, when it started, how long it lasts, what makes it better or worse, and how severe it is.',
  },
  {
    q: 'What should I ask about a new medicine?',
    a: 'What it treats, how to take it, side effects, interactions, what to do if you miss a dose, and how long to take it.',
  },
  {
    q: 'What if symptoms get worse?',
    a: 'Call your clinic. For emergencies (chest pain, breathing trouble, stroke signs, heavy bleeding), call 112 right away.',
  },
];

export function PatientSupport() {
  const { state, dispatch } = useApp();
  const value = (key: Key) => state.checklist?.[key] ?? '';

  // Saved on every change, so leaving the page never loses text.
  const update = (key: Key, text: string) => {
    const base: VisitChecklist = state.checklist ?? {
      id: `chk-${Date.now()}`, mainConcern: '', symptomOnset: '', changesOverTime: '',
      currentMedications: '', knownAllergies: '', questionsForClinician: '', updatedAt: '',
    };
    dispatch({ type: 'SET_CHECKLIST', checklist: { ...base, [key]: text, updatedAt: new Date().toISOString() } });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Visit prep"
        subtitle="Auto-saved checklist. Print a copy for your doctor."
        action={<button onClick={() => window.print()} className="btn bg-white text-violet-800"><Printer size={16} /> Print summary</button>}
      />

      <section className="card grid gap-4 p-5 sm:grid-cols-2 print:hidden" aria-label="Visit checklist">
        {CHECKLIST_FIELDS.map(([key, label]) => (
          <label key={key} className="block text-sm font-semibold">{label}
            <textarea value={value(key)} onChange={(e) => update(key, e.target.value)} rows={3} className="field mt-1 font-normal" />
          </label>
        ))}
      </section>

      <section className="hidden print:block">
        <h1 className="text-xl font-bold">Doctor visit summary: {state.profile.name}</h1>
        {CHECKLIST_FIELDS.map(([key, label]) => (
          <div key={key} className="mt-4 break-inside-avoid">
            <h2 className="font-bold">{label}</h2>
            <p className="min-h-10 whitespace-pre-wrap border-b border-line">{value(key)}</p>
          </div>
        ))}
      </section>

      <section className="space-y-2 print:hidden">
        <h2 className="pt-2 text-lg font-bold">Frequently asked questions</h2>
        {FAQS.map((faq) => (
          <details key={faq.q} className="card group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">
              {faq.q}<ChevronDown size={18} className="shrink-0 text-vt transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-mut">{faq.a}</p>
          </details>
        ))}
      </section>

      <div className="print:hidden"><EmergencyNote /></div>
    </div>
  );
}
