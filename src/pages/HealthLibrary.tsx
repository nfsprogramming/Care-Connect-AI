import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Bookmark, BookmarkCheck, Clock, ExternalLink, BookOpen } from 'lucide-react';
import { ARTICLES } from '../data/articles';
import { useApp } from '../context/AppContext';
import { PageHeader, Modal } from '../components/ui';

const CATEGORIES = ['All', ...new Set(ARTICLES.map((a) => a.category))];
const TONES = ['bg-v text-vt', 'bg-c text-ct', 'bg-m text-mt', 'bg-a text-at'];

export function HealthLibrary() {
  const { state, dispatch } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [showSaved, setShowSaved] = useState(false);
  const selected = ARTICLES.find((a) => a.id === params.get('article'));

  const q = query.trim().toLowerCase();
  const filtered = ARTICLES.filter(
    (a) =>
      (category === 'All' || a.category === category) &&
      (!q || `${a.title} ${a.summary} ${a.content}`.toLowerCase().includes(q)) &&
      (!showSaved || state.savedArticleIds.includes(a.id))
  );

  const isSaved = (id: string) => state.savedArticleIds.includes(id);
  const toggleSave = (id: string) => dispatch({ type: 'TOGGLE_SAVED_ARTICLE', id });

  return (
    <div className="space-y-4">
      <PageHeader title="Health library" subtitle="Simple guides for everyday health." />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-mut" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search articles" placeholder="Search articles" className="field !pl-11" />
        </div>
        <button onClick={() => setShowSaved(!showSaved)} aria-pressed={showSaved} className="chip">
          Saved ({state.savedArticleIds.length})
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className="chip">{c}</button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 && <p className="card col-span-full p-8 text-center text-sm text-mut">No articles match your search.</p>}
        {filtered.map((article) => (
          <article key={article.id} className="card flex flex-col p-3">
            <div className={`${TONES[CATEGORIES.indexOf(article.category) % TONES.length]} grid h-24 place-items-center rounded-2xl`}><BookOpen size={36} /></div>
            <div className="flex flex-1 flex-col px-2 pt-3">
              <p className="text-xs font-bold text-vt">{article.category}</p>
              <h2 className="mt-1 font-bold leading-snug">{article.title}</h2>
              <p className="mt-1 flex-1 text-sm text-mut">{article.summary}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-xs text-mut"><Clock size={13} /> {article.readingTime} min</span>
                <span className="flex gap-1">
                  <button onClick={() => toggleSave(article.id)} className="rounded-full p-2 text-vt hover:bg-v" aria-label={`${isSaved(article.id) ? 'Unsave' : 'Save'} ${article.title}`}>
                    {isSaved(article.id) ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                  </button>
                  <button onClick={() => setParams({ article: article.id })} className="btn btn-soft">Read</button>
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {selected && (
        <Modal title={selected.title} onClose={() => setParams({}, { replace: true })}>
          <p className="text-xs text-mut">{selected.category} · {selected.readingTime} min · {selected.source}</p>
          <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{selected.content}</div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => toggleSave(selected.id)} className="btn btn-primary">{isSaved(selected.id) ? 'Saved ✓' : 'Save article'}</button>
            {selected.sourceUrl?.startsWith('https://') && (
              <a href={selected.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-soft">Source <ExternalLink size={14} /></a>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
