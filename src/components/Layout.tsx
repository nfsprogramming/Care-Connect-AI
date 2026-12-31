import { useLayoutEffect, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Home, MessageCircle, Calendar, BookOpen, Pill, ClipboardList, Settings, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLiquidPill } from '../utils/useLiquidPill';
import { ModeSwitch } from './ModeSwitch';

const NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/chat', label: 'Ask AI', icon: MessageCircle },
  { to: '/appointments', label: 'Visits', icon: Calendar },
  { to: '/library', label: 'Library', icon: BookOpen },
  { to: '/medications', label: 'Medicines', icon: Pill },
];

const iconButton = 'grid h-9 w-9 place-items-center rounded-full card hover:bg-v sm:h-10 sm:w-10';

export function Layout() {
  const { state, sync } = useApp();
  const { pathname } = useLocation();
  const { fontSize, reducedMotion } = state.settings;
  const desktopNavRef = useRef<HTMLElement>(null);
  const desktopItemRefs = useRef<Record<string, HTMLElement | null>>({});
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileItemRefs = useRef<Record<string, HTMLElement | null>>({});

  const activeRoute = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))?.to ?? null;
  const desktopPill = useLiquidPill(desktopNavRef, desktopItemRefs, activeRoute);
  const mobilePill = useLiquidPill(mobileNavRef, mobileItemRefs, activeRoute);

  useLayoutEffect(() => {
    const root = document.documentElement.classList;
    root.remove('dark');
    root.toggle('large-text', fontSize === 'large');
    root.toggle('reduced-motion', reducedMotion);
  }, [fontSize, reducedMotion]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 print:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-full focus:bg-card focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2.5 sm:gap-2 sm:px-4 sm:py-3">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-bold" aria-label="CareConnect home">
            <span className="grad grid h-9 w-9 place-items-center rounded-2xl sm:h-10 sm:w-10">
              <Plus size={20} strokeWidth={3.5} />
            </span>
            <span className="hidden sm:inline">CareConnect</span>
          </Link>

          <nav ref={desktopNavRef} aria-label="Main" className="card relative hidden items-center gap-1 !rounded-full p-1 lg:flex">
            {desktopPill.ready && (
              <span
                aria-hidden="true"
                className="cc-liquid-thumb grad top-1 bottom-1 rounded-full shadow-sm"
                style={{ width: `${desktopPill.w}px`, transform: `translateX(${desktopPill.x}px)` }}
              />
            )}
            {NAV.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                ref={(el) => { desktopItemRefs.current[to] = el; }}
                className={({ isActive }) => `relative z-10 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${isActive ? 'text-white' : 'text-mut hover:text-ink'}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <ModeSwitch compact />
            <NavLink to="/support" className={iconButton} aria-label="Visit prep" title="Visit prep"><ClipboardList size={17} /></NavLink>
            <NavLink to="/settings" className={iconButton} aria-label="Settings" title="Settings"><Settings size={17} /></NavLink>
            <a href="tel:112" className="btn bg-[#c81e3a] !px-2.5 !py-2 text-xs text-white min-[420px]:!px-3.5 sm:!px-4 sm:!py-2.5 sm:text-sm whitespace-nowrap">
              <span className="min-[420px]:hidden">112</span>
              <span className="hidden min-[420px]:inline">SOS · 112</span>
            </a>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-3 pt-1 sm:px-4 sm:pt-2">
        {sync.notice && <p role="alert" className="mb-3 rounded-2xl bg-a p-3 text-sm font-semibold text-at print:hidden">{sync.notice}</p>}
        {sync.status === 'error' && <p role="status" className="mb-3 rounded-2xl bg-c p-3 text-sm font-semibold text-ct print:hidden">Offline. Changes will sync when reconnected.</p>}
        <div key={pathname} className="cc-page">
          <Outlet />
        </div>
        <p className="py-4 text-center text-xs print:hidden"><Link to="/privacy" className="text-mut underline">Privacy</Link></p>
      </main>

      <nav ref={mobileNavRef} aria-label="Main" className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 flex gap-0.5 rounded-3xl border border-line bg-card/95 p-1 shadow-lg backdrop-blur sm:inset-x-3 sm:bottom-3 sm:p-1.5 lg:hidden print:hidden">
        {mobilePill.ready && (
          <span
            aria-hidden="true"
            className="cc-liquid-thumb grad top-1 bottom-1 rounded-2xl shadow-sm sm:top-1.5 sm:bottom-1.5"
            style={{ width: `${mobilePill.w}px`, transform: `translateX(${mobilePill.x}px)` }}
          />
        )}
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            ref={(el) => { mobileItemRefs.current[to] = el; }}
            className={({ isActive }) => `relative z-10 flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-semibold transition-colors sm:text-[11px] ${isActive ? 'text-white' : 'text-mut'}`}
          >
            <Icon size={18} />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
