import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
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
  Moon,
  Sun,
  LogOut,
  Settings,
  Star,
  ChevronDown,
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
import { codes, courses, key, read, worldLessons } from '../worldProgress';
import { CourseMenu } from './courseMenu';
import { Brand } from './brand';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';

const chinese = [
  ['Lộ trình HSK', '/hoc', GraduationCap],
  ['Kỹ năng', '/ky-nang', Headphones],
  ['Chủ đề', '/chu-de', Library],
  ['Tra từ', '/tra-tu', Search],
  ['Hội thoại', '/hoi-thoai', MessagesSquare],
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

export function SiteHeader({ member = false }: { member?: boolean }) {
  const { pathname, hash, search } = useLocation();
  const { user, logout } = useAuthStore();
  const { theme, setTheme } = useUiStore();
  const navigate = useNavigate();
  const studyMenu = useRef<HTMLDetailsElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const current = pathname.startsWith('/lessons/') ? '/courses' : pathname;
  const situation = pathname.startsWith('/chuyen-de/') && codes.find(code => code === pathname.split('/')[2]);
  const base = situation ? courses[situation][2] : '/' + pathname.split('/')[1];
  const school = codes.find(code => code !== 'zh' && courses[code][2] === base);
  const localTabs = [
    ['Khóa giao tiếp', base + '#chuyen-de', MessagesSquare],
    ['Lộ trình', base + '?lo-trinh=1', GraduationCap],
    ['Tổng quan', base + '/tong-quan', LayoutDashboard],
    ['Bảng chữ', base + '/bang-chu', PencilLine],
    ['Kỹ năng', base + '/ky-nang', Headphones],
    ['Chủ đề', base + '/chu-de', Library],
    ['Tra từ', base + '/tu-dien', Search],
    ['Hội thoại', base + '/hoi-thoai', MessagesSquare],
    ['Sổ từ', base + '/so-tu', Bookmark],
    ['Ôn tập', base + '/on-tap', RotateCcw],
  ] as const;
  const active = situation ? base + '#chuyen-de' : school
    ? localTabs.slice(2).find(([, url]) => current === url || current.startsWith(url + '/'))?.[1] || localTabs[1][1]
    : base;
  const drawer = useRef<HTMLDialogElement>(null);
  const [isOpen, setOpen] = useState(false);
  const next = '?next=' + encodeURIComponent(pathname === '/' ? '/dashboard' : pathname + search);
  const links = (items: readonly (readonly [string, string, LucideIcon])[]) =>
    items.map(([label, to, Icon]) => (
      <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>
        <Icon size={18} />{label}
      </Link>
    ));
  function progress(code: (typeof codes)[number]) {
    if (code === 'zh') return 'HSK';
    const track = read(key(user?.id || 'guest', code));
    const done = Object.values(track.scores).filter(score => score === 6).length;
    return done + '/' + worldLessons;
  }
  const sections = user && (
    <>
      <h2>Góc học tập</h2>
      {links([['Tổng quan', '/dashboard', LayoutDashboard]])}
      {school && <>
        <h2>{courses[school][0]}</h2>
        {links(localTabs)}
      </>}
      <h2>Ngôn ngữ</h2>
      {codes.map(code => {
        const [label, , to] = courses[code];
        if (school && to === courses[school][2]) return null;
        return (
          <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>
            <BookOpen size={18} />{label}
            <span className="hn-count">{progress(code)}</span>
          </Link>
        );
      })}
      {!school && pathname !== '/' && <>
        <h2>Tiếng Trung</h2>
        {links([['Khóa giao tiếp', '/tieng-trung#chuyen-de', MessagesSquare]])}
        {links(chinese)}
        {links(study)}
      </>}
      <h2>Cá nhân</h2>
      {links(personal)}
    </>
  );

  function openDrawer() {
    const panel = drawer.current;
    if (!panel || panel.open) return;
    if (menu.current) menu.current.open = false;
    panel.showModal();
    setOpen(true);
    const list = panel.querySelector('nav');
    if (list) list.scrollTop = 0;
    list?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 767px)');
    const resize = () => {
      if (!mobile.matches) drawer.current?.close();
      if (mobile.matches && studyMenu.current) studyMenu.current.open = false;
    };
    mobile.addEventListener('change', resize);
    return () => mobile.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
    drawer.current?.close();
    if (studyMenu.current) studyMenu.current.open = false;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [pathname, hash, search]);
  useEffect(() => {
    const close = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
      if (studyMenu.current && !studyMenu.current.contains(e.target as Node)) studyMenu.current.open = false;
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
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
          {user && (
            <details ref={studyMenu} className="hn-study-menu"
              onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector('summary')?.focus();
                }
              }}
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
              }}>
              <summary aria-label="Góc học tập" title="Góc học tập">
                <GraduationCap size={19} /><b>Góc học tập</b>
              </summary>
              <nav aria-label="Không gian học" onClick={event => {
                if ((event.target as Element).closest('a') && studyMenu.current) studyMenu.current.open = false;
              }}>{sections}</nav>
            </details>
          )}
        </div>
        <CourseMenu />
        <div className="hn-actions">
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
              <details
                ref={menu}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') e.currentTarget.open = false;
                }}
              >
                <summary aria-label="Menu cá nhân">
                  <span>{user.name.trim().slice(0, 1).toUpperCase()}</span>
                  <ChevronDown size={14} />
                </summary>
                <div className="hn-menu">
                  <strong>{user.name}</strong>

                  <Link to="/profile">Hồ sơ</Link>
                  <Link to="/settings">
                    <Settings size={16} />
                    Cài đặt
                  </Link>
                  {member && (
                    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}Giao diện{' '}
                      {theme === 'dark' ? 'sáng' : 'tối'}
                    </button>
                  )}
                  {user.roles.includes('admin') && <Link to="/admin">Quản trị</Link>}
                  <button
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
          {user ? <nav aria-label="Điều hướng di động">{sections}</nav> : <GuestLanguages />}
        </div>
      </dialog>
    </div>
  );
}
