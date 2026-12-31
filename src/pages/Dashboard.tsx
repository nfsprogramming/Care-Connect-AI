import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Pill, BookOpen, ClipboardList } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ARTICLES } from '../data/articles';
import { formatDate } from '../utils/date';
import { EmergencyNote } from '../components/ui';
import { CHECKLIST_FIELDS } from './PatientSupport';

const TILES = [
  { to: '/appointments', title: 'Book a visit', sub: 'Demo slots', icon: Calendar, tone: 'bg-v text-vt' },
  { to: '/medications', title: 'Medicines', sub: 'Safety basics', icon: Pill, tone: 'bg-c text-ct' },
  { to: '/library', title: 'Health library', sub: `${ARTICLES.length} articles`, icon: BookOpen, tone: 'bg-m text-mt' },
  { to: '/support', title: 'Visit prep', sub: 'Print a summary', icon: ClipboardList, tone: 'bg-a text-at' },
];

const PROMPTS = ['Cold or flu?', 'Explain blood pressure', 'How do I sleep better?'];

export function Dashboard() {
  const { state, sendMessage } = useApp();
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');

  const ask = (text: string) => {
    if (!text.trim()) return;
    void sendMessage(text.trim());
    navigate('/chat');
  };

  const next = state.appointments
    .filter((a) => a.status === 'upcoming')
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
  const filled = CHECKLIST_FIELDS.filter(([key]) => state.checklist?.[key]?.trim()).length;
  const saved = ARTICLES.filter((a) => state.savedArticleIds.includes(a.id)).slice(0, 2);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="grad relative overflow-hidden rounded-3xl p-5 sm:p-8 lg:col-span-2">
          <svg aria-hidden="true" viewBox="0 0 220 180" className="pointer-events-none absolute -right-6 -top-6 hidden h-52 w-64 sm:block">
            <circle cx="160" cy="40" r="100" fill="#fff" opacity=".08" />
            <circle cx="160" cy="40" r="60" fill="#fff" opacity=".1" />
            <path d="M0 100h50l12-22 16 48 18-70 16 52 10-8h100" fill="none" stroke="#5eead4" strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <p className="relative text-sm text-violet-100">{greeting}, {state.profile.name}</p>
          <h1 className="relative mt-2 text-[1.75rem] font-bold leading-tight sm:text-4xl">How are you<br />feeling today?</h1>
          <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="relative mt-5 flex items-center gap-1.5 rounded-full bg-white p-1.5 shadow-sm transition focus-within:shadow-[0_0_0_3px_rgb(255_255_255/.35)] sm:mt-6 sm:gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              aria-label="Ask a health question"
              maxLength={4000}
              placeholder="Ask about a symptom"
              className="min-w-0 flex-1 border-0 bg-transparent px-3 py-1 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:outline-none focus-visible:outline-none sm:px-4"
            />
            <button type="submit" aria-label="Ask" className="grad-coral grid h-9 w-9 shrink-0 place-items-center rounded-full sm:h-10 sm:w-10"><ArrowRight size={17} /></button>
          </form>
          <div className="relative mt-3 flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <button key={p} onClick={() => ask(p)} className="rounded-full bg-white/20 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/30">{p}</button>
            ))}
          </div>
        </section>

        <section className="grad-coral flex flex-col justify-between gap-6 rounded-3xl p-6">
          <div>
            <p className="text-sm text-rose-100">Your next visit</p>
            {next ? (
              <>
                <div className="mt-3 flex items-center gap-4">
                  <span className="text-6xl font-bold">{next.date.slice(8)}</span>
                  <span className="text-sm"><b className="block">{formatDate(next.date, { month: 'long' })}</b>{next.time}</span>
                </div>
                <div className="my-4 border-t-2 border-dashed border-white/40" />
                <p className="font-bold">{next.purpose}</p>
                <p className="text-sm text-rose-100">{next.provider}</p>
              </>
            ) : (
              <p className="mt-4 text-2xl font-bold leading-snug">Nothing booked yet</p>
            )}
          </div>
          <Link to="/appointments" className="btn bg-white text-rose-700">{next ? 'Manage visit' : 'Book a visit'}</Link>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {TILES.map(({ to, title, sub, icon: Icon, tone }) => (
          <Link key={to} to={to} className={`${tone} rounded-3xl p-4 transition-transform hover:-translate-y-1 sm:p-5`}>
            <Icon size={26} className="sm:h-[30px] sm:w-[30px]" />
            <span className="mt-3 block text-sm font-bold sm:mt-4 sm:text-base">{title}</span>
            <span className="block text-xs text-mut">{sub}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/support" className="card flex items-center gap-5 p-5">
          <svg viewBox="0 0 96 96" className="h-24 w-24 shrink-0" aria-hidden="true">
            <circle cx="48" cy="48" r="36" fill="none" stroke="var(--line)" strokeWidth="10" />
            {filled > 0 && <circle cx="48" cy="48" r="36" fill="none" stroke="#14b8a6" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(filled / CHECKLIST_FIELDS.length) * 226} 227`} transform="rotate(-90 48 48)" />}
            <text x="48" y="54" textAnchor="middle" fill="var(--ink)" fontSize="17" fontWeight="700">{filled}/{CHECKLIST_FIELDS.length}</text>
          </svg>
          <span><b className="block">Visit checklist</b><span className="text-sm text-vt">{filled ? 'Continue' : 'Start'} →</span></span>
        </Link>
        {saved.map((article, i) => (
          <Link key={article.id} to={`/library?article=${article.id}`} className="card overflow-hidden p-3">
            <div className={`${i ? 'bg-v text-vt' : 'bg-c text-ct'} grid h-20 place-items-center rounded-2xl`}><BookOpen size={32} /></div>
            <b className="mt-3 block text-sm">{article.title}</b>
            <span className="text-xs text-mut">Saved · {article.readingTime} min read</span>
          </Link>
        ))}
        {saved.length === 0 && (
          <Link to="/library" className="card grid place-items-center p-5 text-center text-sm text-mut md:col-span-2">Save articles in the library and they'll appear here.</Link>
        )}
      </div>

      <EmergencyNote />
    </div>
  );
}
