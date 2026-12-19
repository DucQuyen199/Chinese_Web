import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { Brand } from './brand';
import { SiteHeader } from './navigation/navigation';
import { StudyFooter } from './study';

export function AppShell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
  const personal = ['/notebook', '/my-vocabulary', '/statistics', '/leaderboard'].includes(pathname);
  const admin = pathname.startsWith('/admin');
  const learning = /^\/(situations|courses|lessons|vocabulary|my-vocabulary|review|listening|speaking|reading|writing|characters|radicals|grammar|hsk)(\/|$)/.test(pathname);
  return (
    <div className="hn-space">
      <SiteHeader />
      <main className={admin ? 'hn-admin' : personal ? 'hn-body personal-content' : learning ? 'hn-body study-content' : 'hn-body'}>
        <Outlet />
      </main>
      {!admin && <StudyFooter />}
    </div>
  );
}
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, isBootstrapping } = useAuthStore();
  if (isBootstrapping)
    return (
      <div className="boot-screen">
        <Brand />
        <div className="boot-spinner" />
        <p>Đang mở không gian học của bạn…</p>
      </div>
    );
  if (!user) return <NavigateToLogin />;
  return <>{children}</>;
}
function NavigateToLogin() {
  const location = useLocation();
  return <LinkRedirect to={`/login?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`} />;
}
function LinkRedirect({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      {' '}
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
