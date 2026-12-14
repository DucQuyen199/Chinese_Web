import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  House,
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
  Rows3,
  Languages,
  PencilLine,
  Mic,
  SpellCheck,
  Bookmark,
  Trophy,
  BookMarked,
  ListChecks,
  Library,
} from 'lucide-react';
import { Brand } from './brand';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';

const globalTabs = [
  ['Trang chủ', '/', House],
  ['Tiếng Trung', '/tieng-trung', BookOpen],
  ['Tiếng Nhật', '/tieng-nhat', BookOpen],
  ['Tiếng Anh', '/tieng-anh', BookOpen],
  ['Tiếng Hàn', '/tieng-han', BookOpen],
] as const;
const publicTabs = [
  ['Ngôn ngữ', '/', Languages],
  ['Lộ trình HSK', '/hoc', GraduationCap],
  ['Kỹ năng', '/ky-nang', Headphones],
  ['Chủ đề', '/chu-de', Library],
  ['Tra từ', '/tra-tu', Search],
  ['Hội thoại', '/hoi-thoai', MessagesSquare],
] as const;
const mainTabs = [
  ['Trang chủ', '/', House],
  ['Tổng quan', '/dashboard', LayoutDashboard],
  ['Khóa học', '/courses', GraduationCap],
  ['Luyện thi', '/hsk', ListChecks],
  ['Từ vựng', '/vocabulary', BookOpen],
  ['Ôn tập', '/review', Star],
  ['Thống kê', '/statistics', ChartColumn],
] as const;
const extraTabs = [
  ['Lộ trình HSK', '/hoc', BookMarked],
  ['Nghe', '/listening', Headphones],
  ['Nói', '/speaking', Mic],
  ['Đọc', '/reading', BookOpen],
  ['Viết', '/writing', PencilLine],
  ['Hán tự', '/characters', Languages],
  ['Bộ thủ', '/radicals', Library],
  ['Ngữ pháp', '/grammar', SpellCheck],
  ['Sổ tay', '/notebook', NotebookPen],
  ['Từ đã lưu', '/my-vocabulary', Bookmark],
  ['Xếp hạng', '/leaderboard', Trophy],
] as const;
export function SiteHeader({ member = false }: { member?: boolean }) {
  const { pathname, hash, search } = useLocation();
  const { user, logout } = useAuthStore();
  const { theme, setTheme } = useUiStore();
  const navigate = useNavigate();
  const nav = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const current = pathname.startsWith('/lessons/') ? '/courses' : pathname;
  const base = '/' + pathname.split('/')[1];
  const school = globalTabs.slice(2).find(([, to]) => to === base);
  const localTabs = [
    ['Ngôn ngữ', '/', Languages],
    ['Lộ trình', base, GraduationCap],
    ['Tổng quan', base + '/tong-quan', LayoutDashboard],
    ['Kỹ năng', base + '/ky-nang', Headphones],
    ['Chủ đề', base + '/chu-de', Library],
    ['Tra từ', base + '/tu-dien', Search],
    ['Hội thoại', base + '/hoi-thoai', MessagesSquare],
  ] as const;
  const active = school
    ? localTabs.slice(2).find(([, url]) => current === url || current.startsWith(url + '/'))?.[1] || base
    : '';
  const selected = (to: string) =>
    school ? active === to : current === to || (to !== '/' && current.startsWith(to + '/'));
  const secondary = extraTabs.find(([, url]) => selected(url));
  const more = useRef<HTMLDetailsElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const [isOpen, setOpen] = useState(false);
  const world =
    globalTabs.some(([, url]) => pathname === url || pathname.startsWith(url + '/')) &&
    pathname !== '/tieng-trung';
  const tabs = member ? mainTabs : school ? localTabs : world ? globalTabs : publicTabs;
  const next = '?next=' + encodeURIComponent(pathname + search);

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
    const mobile = window.matchMedia('(max-width: 820px)');
    const resize = () => {
      if (!mobile.matches) drawer.current?.close();
      if (more.current) more.current.open = false;
    };
    mobile.addEventListener('change', resize);
    return () => mobile.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
    if (more.current) more.current.open = false;
    drawer.current?.close();
    const target = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (target && nav.current) nav.current.scrollLeft = target.offsetLeft - nav.current.offsetLeft - 8;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [pathname, hash, search]);
  useEffect(() => {
    const close = (e: Event) => {
      if (more.current && !more.current.contains(e.target as Node)) more.current.open = false;
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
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
          aria-label="Mở menu điều hướng"
          aria-haspopup="dialog"
          aria-controls="mobile-navigation"
          aria-expanded={isOpen}
          onClick={openDrawer}
        >
          <Menu size={23} />
        </button>
        <Brand />
        <nav ref={nav} className="hn-tabs" aria-label={member ? 'Không gian học' : 'Điều hướng chính'}>
          {tabs.map(([title, to, I]) => (
            <Link key={to} aria-current={selected(to) ? 'page' : undefined} to={to}>
              <I size={16} />
              {title}
            </Link>
          ))}
        </nav>
        <div className="hn-actions">
          {member && (
            <>
              <details
                ref={more}
                className="hn-more"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') e.currentTarget.open = false;
                }}
              >
                <summary aria-label="Thêm mục học" className={secondary ? 'is-extra' : ''}>
                  <Rows3 size={19} />
                  <b>{secondary?.[0] || 'Thêm'}</b>
                  <ChevronDown size={13} />
                </summary>
                <div className="hn-menu hn-extra">
                  {extraTabs.map(([name, to, I]) => (
                    <Link key={to} to={to} aria-current={selected(to) ? 'page' : undefined}>
                      <I size={16} />
                      {name}
                    </Link>
                  ))}
                </div>
              </details>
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
              {!member && (
                <Link to="/dashboard" className="hn-cta">
                  <LayoutDashboard size={16} />
                  {world ? 'Góc HSK' : 'Góc học tập'}
                </Link>
              )}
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
        className="hn-drawer"
        aria-label="Menu điều hướng"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest('a')) {
            e.currentTarget.close();
          }
        }}
      >
        <div className="hn-drawer-panel">
          <div className="hn-drawer-top">
            <Brand />
            <button type="button" aria-label="Đóng menu" onClick={() => drawer.current?.close()}>
              <X size={22} />
            </button>
          </div>
          <nav aria-label="Điều hướng di động">
            <h2>{member ? 'Góc học tập' : 'Khám phá'}</h2>
            {tabs.map(([label, to, Icon]) => (
              <Link key={to} to={to} aria-current={selected(to) ? 'page' : undefined}>
                <Icon size={20} />
                {label}
              </Link>
            ))}
            {member && (
              <>
                <h2>Luyện tập và học liệu</h2>
                {extraTabs.map(([label, to, Icon]) => (
                  <Link key={to} to={to} aria-current={selected(to) ? 'page' : undefined}>
                    <Icon size={20} />
                    {label}
                  </Link>
                ))}
              </>
            )}
          </nav>
          {!member && (
            <div className="hn-drawer-actions">
              {user ? (
                <Link className="hn-cta" to="/dashboard">
                  <LayoutDashboard size={18} />
                  Góc học tập
                </Link>
              ) : (
                <>
                  <Link to={'/login' + next}>Đăng nhập</Link>
                  <Link className="hn-cta" to={'/register' + next}>
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
