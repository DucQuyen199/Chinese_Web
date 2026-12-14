import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
  CircleAlert,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiPost } from '../api/client';
import { Brand } from '../components/brand';
import { useAuthStore } from '../stores/auth.store';
import type { User } from '../types';
import './auth.css';

type Mode = 'login' | 'register' | 'forgot';
type Fields = { name: string; email: string; password: string; agree: boolean; remember: boolean };
const emailKey = 'hanlearn-remembered-email';
const titles = { login: 'Đăng nhập', register: 'Tạo tài khoản', forgot: 'Quên mật khẩu?' };

function destination(search: string) {
  const next = new URLSearchParams(search).get('next');
  if (next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) {
    try {
      const url = new URL(next, window.location.origin);
      if (
        url.origin === window.location.origin &&
        !['/login', '/register', '/forgot-password'].includes(url.pathname)
      )
        return url.pathname + url.search + url.hash;
    } catch {
      /* fall back to dashboard */
    }
  }
  return '/dashboard';
}
function AccountFrame({ mode, children }: { mode: Mode; children: ReactNode }) {
  const signup = mode === 'register';
  useEffect(() => {
    const old = document.title;
    document.title = titles[mode] + ' · HanLearn';
    return () => {
      document.title = old;
    };
  }, [mode]);
  return (
    <div className="passport">
      <header>
        <Brand />
        <Link to="/">
          <ArrowLeft size={16} />
          Trang chủ
        </Link>
      </header>
      <main>
        <aside>
          <div className="pass-greeting">
            <span lang="zh-CN">{signup ? '你好！' : '欢迎回来！'}</span>
            <div>{signup ? 'Nǐ hǎo!' : 'Huānyíng huílái!'}</div>
            <p>{signup ? 'Xin chào!' : 'Chào mừng bạn trở lại!'}</p>
          </div>
          <img src="/panda.webp" width="840" height="560" alt="Gấu trúc HanLearn đang luyện nghe và đọc sách" />
          <div className="pass-summary">
            <span>HSK 1–4</span>
            <i />
            120 bài học
            <i />4 kỹ năng
          </div>
        </aside>
        <section>{children}</section>
      </main>
      <footer>
        <span>© {new Date().getFullYear()} HanLearn</span>
        <Link to="/hoc">
          <BookOpen size={16} />
          Học thử 3 bài đầu HSK 1 <ArrowRight size={15} />
        </Link>
      </footer>
    </div>
  );
}

function AccountForm({ signup }: { signup: boolean }) {
  const mode = signup ? 'register' : 'login';
  const { search } = useLocation();
  const next = destination(search);
  const query = next === '/dashboard' ? '' : '?next=' + encodeURIComponent(next);
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.setSession);
  const cache = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [server, setServer] = useState('');
  const [email] = useState(() => {
    try {
      return signup ? '' : localStorage.getItem(emailKey) || '';
    } catch {
      return '';
    }
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({ defaultValues: { email, remember: !!email, agree: false }, mode: 'onTouched' });
  async function submit(values: Fields) {
    setServer('');
    const credentials = { email: values.email.trim(), password: values.password };
    try {
      const res = await apiPost<{ accessToken: string; user: User }>(
        '/auth/' + mode,
        signup ? { ...credentials, name: values.name.trim() } : credentials,
      );
      if (!signup) {
        try {
          if (values.remember) localStorage.setItem(emailKey, credentials.email);
          else localStorage.removeItem(emailKey);
        } catch {
          /* storage is optional */
        }
      }
      cache.clear();
      session(res.accessToken, res.user);
      navigate(next, { replace: true });
    } catch (error) {
      setServer(
        isAxiosError(error)
          ? error.response?.data?.message || 'Không thể kết nối máy chủ. Vui lòng thử lại.'
          : 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.',
      );
    }
  }
  const feedback = (id: keyof Fields) =>
    errors[id] && (
      <p role="alert" className="pass-error" id={id + '-error'}>
        {errors[id]?.message}
      </p>
    );
  return (
    <AccountFrame mode={mode}>
      <nav aria-label="Tài khoản">
        <Link to={'/login' + query} aria-current={!signup ? 'page' : undefined}>
          Đăng nhập
        </Link>
        <Link to={'/register' + query} aria-current={signup ? 'page' : undefined}>
          Đăng ký
        </Link>
      </nav>
      <h1>{titles[mode]}</h1>
      <p>
        {signup
          ? 'Đăng ký miễn phí để lưu từ vựng và theo dõi tiến độ khóa học.'
          : next.startsWith('/hoc')?'Đăng nhập để mở đủ 120 bài và tiếp tục bài bạn vừa chọn.':'Mở góc học tập và tiếp tục bài học của bạn.'}
      </p>
      <form noValidate onSubmit={handleSubmit(submit)} onChange={() => setServer('')}>
        {signup && (
          <div>
            <label htmlFor="name">Họ và tên</label>
            <div className="pass-field">
              <UserRound />
              <input
                id="name"
                autoComplete="name"
                placeholder="Nguyễn Minh Anh"
                maxLength={80}
                required
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'name-error' : undefined}
                {...register('name', {
                  validate: (v) => v.trim().length >= 2 || 'Họ và tên cần ít nhất 2 ký tự.',
                })}
              />
            </div>
            {feedback('name')}
          </div>
        )}
        <div>
          <label htmlFor="email">Email</label>
          <div className="pass-field">
            <Mail />
            <input
              id="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete={signup ? 'email' : 'username'}
              placeholder="ban@example.com"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email', {
                required: 'Nhập địa chỉ email của bạn.',
                validate: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Kiểm tra lại địa chỉ email.',
              })}
            />
          </div>
          {feedback('email')}
        </div>
        <div>
          <div className="pass-label">
            <label htmlFor="password">Mật khẩu</label>
            {!signup && <Link to={'/forgot-password' + query}>Quên mật khẩu?</Link>}
          </div>
          <div className="pass-field">
            <LockKeyhole />
            <input
              id="password"
              type={visible ? 'text' : 'password'}
              required
              autoComplete={signup ? 'new-password' : 'current-password'}
              placeholder={signup ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password', {
                required: 'Nhập mật khẩu của bạn.',
                validate: (v) => !signup || Array.from(v).length >= 8 || 'Mật khẩu cần ít nhất 8 ký tự.',
              })}
            />
            <button
              type="button"
              aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {feedback('password')}
        </div>
        {signup ? (
          <div>
            <label className="pass-check">
              <input
                type="checkbox"
                required
                aria-invalid={!!errors.agree}
                aria-describedby={errors.agree ? 'agree-error' : undefined}
                {...register('agree', { required: 'Vui lòng xác nhận trước khi tạo tài khoản.' })}
              />
              <span>Tôi đồng ý với điều kiện sử dụng và cách lưu dữ liệu bên dưới.</span>
            </label>
            {feedback('agree')}
            <details>
              <summary>Điều kiện sử dụng và dữ liệu cá nhân</summary>
              <p>
                Hãy dùng email của bạn và giữ kín mật khẩu. HanLearn lưu tên, email và tiến độ khóa học trên máy
                chủ. Từ yêu thích, ghi chú và tiến độ luyện HSK được lưu riêng trên trình duyệt này.
              </p>
            </details>
          </div>
        ) : (
          <label className="pass-check">
            <input
              type="checkbox"
              {...register('remember', {
                onChange: (e) => {
                  if (!e.target.checked)
                    try {
                      localStorage.removeItem(emailKey);
                    } catch {
                      /* storage is optional */
                    }
                },
              })}
            />
            Nhớ email trên thiết bị này
          </label>
        )}
        {server && (
          <div role="alert" className="pass-alert">
            <CircleAlert size={18} />
            {server}
          </div>
        )}
        <button className="pass-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <LoaderCircle className="spin" size={18} />
              Đang xử lý…
            </>
          ) : (
            <>
              {titles[mode]}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
      <div className="pass-switch">
        {signup ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
        <Link to={(signup ? '/login' : '/register') + query}>{signup ? 'Đăng nhập' : 'Đăng ký miễn phí'}</Link>
      </div>
    </AccountFrame>
  );
}
export function LoginPage() {
  return <AccountForm signup={false} />;
}
export function RegisterPage() {
  return <AccountForm signup />;
}
export function ForgotPasswordPage() {
  const { search } = useLocation();
  return (
    <AccountFrame mode="forgot">
      <KeyRound size={34} />
      <h1>Quên mật khẩu?</h1>
      <p>
        HanLearn chưa hỗ trợ đặt lại mật khẩu qua email. Bạn có thể kiểm tra mật khẩu đã lưu trong trình duyệt hoặc
        liên hệ người quản trị trang để được hỗ trợ.
      </p>
      <Link className="pass-submit" to={'/login' + search}>
        <ArrowLeft size={16} />
        Quay lại đăng nhập
      </Link>
    </AccountFrame>
  );
}
