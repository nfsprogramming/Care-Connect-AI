import { PageHeader } from '../components/ui';
import { backendEnabled } from '../backend/config';

const SECTIONS = [
  ['On this device', 'Visits, chats, checklist, saved articles, and profile stay in your browser.'],
  ['Live AI', 'Only when allowed: messages go to the AI provider whose key you paste (NVIDIA, Google, Anthropic, or OpenAI). Emergency texts stay local and are never sent.'],
  ...(backendEnabled
    ? [['Your account', 'When signed in, data syncs to Supabase. Delete it anytime in Settings.']]
    : []),
  ['Not medical care', 'General info only. In an emergency call 112.'],
];

export function Privacy() {
  return (
    <div className="space-y-4">
      <PageHeader title="Privacy" subtitle="What is stored and what leaves your device." />
      {SECTIONS.map(([title, body]) => (
        <section key={title} className="card p-5">
          <h2 className="font-bold">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-mut">{body}</p>
        </section>
      ))}
    </div>
  );
}
