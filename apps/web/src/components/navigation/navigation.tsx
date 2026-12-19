import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WordPanel } from '../../features/assistant/wordPanel';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
  GraduationCap,
  Headphones,
  BookOpen,
  MessagesSquare,
  Search,
  LayoutDashboard,
  ChartColumn,
  Bell,
  LogOut,
  Settings,
  Star,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  RotateCcw,
  Languages,
  PencilLine,
  Mic,
  SpellCheck,
  Bookmark,
  Trophy,
  ListChecks,
  Library,
} from 'lucide-react';
import { codes, courses } from '../../features/study/worldProgress';
import { languageBits, useLanguages } from '../../features/study/accountProgress';
import { CourseMenu } from './courseMenu';
import { Brand } from '../brand';
import { useAuthStore } from '../../stores/auth.store';
import { ThemeToggle } from '../theme';

const chinese = [
  ['Lộ trình HSK', '/learn', GraduationCap],
  ['Kỹ năng', '/skills', Headphones],
  ['Chủ đề', '/topics', Library],
  ['Tra từ', '/dictionary', Search],
  ['Hội thoại', '/dialogues', MessagesSquare],
] as const;
const study = [
  ['Khóa học', '/courses', GraduationCap],
  ['Luyện thi', '/hsk', ListChecks],
  ['Từ vựng', '/vocabulary', BookOpen],
  ['Ôn tập', '/review', Star],
  ['Nghe', '/listening', Headphones],
  ['Nói', '/speaking', Mic],
  ['Đọc', '/reading', BookOpen],
  ['Viết', '/writing', PencilLine],
  ['Hán tự', '/characters', Languages],
  ['Bộ thủ', '/radicals', Library],
  ['Ngữ pháp', '/grammar', SpellCheck],
] as const;
const personal = [
  ['Sổ tay', '/notebook', NotebookPen],
  ['Từ đã lưu', '/my-vocabulary', Bookmark],
  ['Thống kê', '/statistics', ChartColumn],
  ['Xếp hạng', '/leaderboard', Trophy],
] as const;
const symbols = { zh: '中', ja: 'あ', en: 'Aa', ko: '한' };

function GuestLanguages() {
  const { pathname } = useLocation();
  return (
    <nav className="guest-languages" aria-label="Chọn ngôn ngữ">
      {codes.map(code => {
        const [name, , href] = courses[code];
        return (
          <Link key={code} to={href} aria-label={name} title={name}
            aria-current={pathname === href ? 'page' : undefined}>
            <span lang={code} aria-hidden="true">{symbols[code]}</span>
            {name.replace('Tiếng ', '')}
          </Link>
        );
      })}
    </nav>
  );
}

function AccountMenu() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname, hash, search } = useLocation();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname, hash, search]);
  useEffect(() => {
    const close = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  if (!user) return null;
  return (
    <details
      ref={menu}
      className="account-menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.open = false;
      }}
    >
      <summary aria-label="Menu cá nhân" title={user.name}>
        <span>{user.name.trim().slice(0, 1).toUpperCase()}</span>
        <strong>{user.name}</strong>
        <ChevronUp size={16} aria-hidden="true" />
      </summary>
      <div className="hn-menu">
        <strong>{user.name}</strong>
        <Link to="/profile">Hồ sơ</Link>
        <Link to="/settings">
          <Settings size={16} />
          Cài đặt
        </Link>
        {user.roles.includes('admin') && <Link to="/admin">Quản trị</Link>}
        <button
          type="button"
          onClick={async () => {
            try {
              await logout();
            } finally {
              navigate('/');
            }
          }}
        >
          <LogOut size={16} />
          Đăng xuất
        </button>
      </div>
    </details>
  );
}

// Page components mount separate headers. Preserve the menu, not the page scroll.
const sidebarState = { owner: '', top: 0, expanded: [] as string[] };

export function SiteHeader() {
  const { pathname, hash, search } = useLocation();
  const { user } = useAuthStore();
  const { mask } = useLanguages();
  const current = pathname.startsWith('/lessons/') ? '/courses' : pathname;
  const situation = pathname.startsWith('/situations/') && codes.find(code => code === pathname.split('/')[2]);
  const base = situation ? courses[situation][2] : '/' + pathname.split('/')[1];
  const school = codes.find(code => code !== 'zh' && courses[code][2] === base);
  const languageTabs = (base: string) => [
    ['Lộ trình', base + '?roadmap=1', GraduationCap],
    ['Tổng quan', base + '/overview', LayoutDashboard],
    ['Bảng chữ', base + '/alphabet', PencilLine],
    ['Kỹ năng', base + '/skills', Headphones],
    ['Từ vựng', base + '/vocabulary', Library],
    ['Luyện nghe', base + '/listening', Headphones],
    ['Luyện nói', base + '/speaking', Mic],
    ['Luyện đọc', base + '/reading', BookOpen],
    ['Luyện viết', base + '/writing', PencilLine],
    ['Kiểm tra', base + '/quiz', ListChecks],
    ['Chủ đề', base + '/topics', Library],
    ['Tra từ', base + '/dictionary', Search],
    ['Hội thoại', base + '/dialogues', MessagesSquare],
    ['Sổ từ', base + '/wordbook', Bookmark],
    ['Ôn tập', base + '/review', RotateCcw],
  ] as const;
  const [roadmap, ...localTabs] = languageTabs(base);
  const active = school && !situation
    ? localTabs.find(([, url]) => current === url || current.startsWith(url + '/'))?.[1] || roadmap[1]
    : base;
  const drawer = useRef<HTMLDialogElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem('hanlearn.sidebar.compact') === '1'; }
    catch { return false; }
  });
  function resizeSidebar(value: boolean) {
    setCompact(value);
    try { localStorage.setItem('hanlearn.sidebar.compact', value ? '1' : '0'); }
    catch { /* Keep the in-memory setting when storage is unavailable. */ }
  }
  const toggleLabel = compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên';
  useLayoutEffect(() => {
    const nav = sidebar.current?.querySelector('nav');
    if (!nav || !user || compact) return;
    const owner = user.id;
    if (sidebarState.owner === owner) {
      nav.querySelectorAll('details').forEach(item => {
        if (sidebarState.expanded.includes(item.dataset.lang!)) item.open = true;
      });
      nav.scrollTop = sidebarState.top;
    }
    return () => {
      if (!nav.clientHeight) return;
      sidebarState.owner = owner;
      sidebarState.top = nav.scrollTop;
      sidebarState.expanded = Array.from(nav.querySelectorAll('details[open]'), el => el.getAttribute('data-lang')!);
    };
  }, [user?.id, compact]);
  const next = '?next=' + encodeURIComponent(pathname === '/' ? '/dashboard' : pathname + search);
  const hskModes: Record<string, string> = {
    '/vocabulary': 'words', '/listening': 'listening', '/speaking': 'speaking', '/reading': 'reading', '/writing': 'writing',
  };
  const hskParams = new URLSearchParams(search);
  const hskMode = pathname === '/learn' ? hskParams.get('mode') : null;
  function destination(url: string) {
    if (url === '/review') return '/learn?scene=1';
    if (!hskModes[url]) return url;
    const params = new URLSearchParams({ mode: hskModes[url] });
    if (pathname === '/learn') {
      for (const key of ['level', 'lesson']) {
        const value = hskParams.get(key);
        if (value) params.set(key, value);
      }
    }
    return '/learn?' + params;
  }
  const links = (items: readonly (readonly [string, string, LucideIcon])[], selected = active) =>
    items.map(([label, to, Icon]) => (
      <Link key={to} to={destination(to)} title={label} aria-label={label} aria-current={selected === to ? 'page' : undefined}>
        <Icon size={18} /><span>{label}</span>
      </Link>
    ));
  const selectedPath = hskMode ? Object.keys(hskModes).find(k => hskModes[k] === hskMode) || active : pathname === base && !search ? base + hash : pathname.startsWith('/lessons/') ? current : active;
  const studyNavigation = user && (
    <nav aria-label="Điều hướng học tập">
      {links([['Góc học tập', '/dashboard', LayoutDashboard]])}
      <h2>Ngôn ngữ</h2>
      {codes.filter(code => mask & languageBits[code]).map(code => {
        const [name, , url] = courses[code];
        const selected = base === url || (code === 'zh' &&
          [...chinese, ...study].some(([, path]) => path === selectedPath));
        return (
          <details key={url} className="language-tree" data-lang={code} open={selected}>
            <summary title={name} aria-label={name} onClick={event => {
              if (!compact || !event.currentTarget.closest('.study-sidebar')) return;
              event.preventDefault();
              event.currentTarget.parentElement!.setAttribute('open', '');
              resizeSidebar(false);
            }}>
              <b lang={code}>{symbols[code]}</b>
              <strong>{name}</strong>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div>
              {code === 'zh' ? <>
                {links(chinese, selectedPath)}
                {links(study, selectedPath)}
              </> : links(languageTabs(url), selectedPath)}
            </div>
          </details>
        );
      })}
      <h2>Cá nhân</h2>
      {links(personal)}
    </nav>
  );

  function openDrawer() {
    const panel = drawer.current;
    if (!panel || panel.open) return;
    panel.showModal();
    setOpen(true);
    const list = panel.querySelector('nav');
    if (list) list.scrollTop = 0;
    list?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    const mobile = window.matchMedia(user ? '(max-width: 1023px)' : '(max-width: 767px)');
    const resize = () => {
      if (!mobile.matches) drawer.current?.close();
    };
    mobile.addEventListener('change', resize);
    return () => mobile.removeEventListener('change', resize);
  }, [user]);
  useEffect(() => {
    drawer.current?.close();
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [pathname, hash, search]);
  return (
    <div className="hn-head">
      <div className="hn-row">
        <button
          type="button"
          className="hn-drawer-toggle"
          aria-label={user ? 'Mở menu điều hướng' : 'Chọn ngôn ngữ'}
          aria-haspopup="dialog"
          aria-controls="mobile-navigation"
          aria-expanded={isOpen}
          onClick={openDrawer}
        >
          {user ? <Menu size={23} /> : <Languages size={22} />}
        </button>
        <div className="hn-brand-group">
          <Brand />
        </div>
        {!user && <CourseMenu />}
        <div className="hn-actions">
          <ThemeToggle />
          {user && (
            <>
              <Link aria-label="Tìm kiếm" to="/search">
                <Search size={19} />
              </Link>
              <Link aria-label="Thông báo" to="/notifications">
                <Bell size={19} />
              </Link>
            </>
          )}
          {user ? (
            <>
              <WordPanel key={user.id} initial={situation || school || 'zh'} />
            </>
          ) : (
            <>
              <Link to={'/login' + next} className="hn-login">
                Đăng nhập
              </Link>
              <Link className="hn-cta" to={'/register' + next}>
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>
      {user && (
        <aside ref={sidebar} className="hn-drawer study-sidebar" data-compact={compact}>
          <div className="sidebar-brand">
            {!compact && <Brand />}
            <button type="button" className="sidebar-toggle" aria-label={toggleLabel} title={toggleLabel}
              aria-expanded={!compact} onClick={() => resizeSidebar(!compact)}>
              {compact ? <PanelLeftOpen size={21} /> : <PanelLeftClose size={21} />}
            </button>
          </div>
          {studyNavigation}
          <AccountMenu />
        </aside>
      )}
      <dialog
        ref={drawer}
        id="mobile-navigation"
        className={user ? 'hn-drawer' : 'hn-drawer guest-drawer'}
        aria-label={user ? 'Menu điều hướng' : 'Ngôn ngữ'}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest('a')) {
            e.currentTarget.close();
          }
        }}
      >
        <div className="hn-drawer-panel">
          <div className="hn-drawer-top">
            {user && <Brand />}
            <button type="button" aria-label="Đóng menu" onClick={() => drawer.current?.close()}>
              <X size={22} />
            </button>
          </div>
          {user ? <>{studyNavigation}<AccountMenu /></> : <GuestLanguages />}
        </div>
      </dialog>
    </div>
  );
}
