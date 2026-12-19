import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout';
import { Pic } from '../../components/study';
import { useMyDashboard } from './dashboard';
import { useUiStore } from '../../stores/ui.store';
import { useAuthStore } from '../../stores/auth.store';
import { starts } from '../study/courseData';
import { useTerms } from '../study/studyData';
import type { Materials } from '../study/materials';
import { PageSkeleton, ErrorState } from '../../components/states';

export function ProfilePage() {
  const u = useAuthStore((s) => s.user);
  const q = useMyDashboard();
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorState retry={() => void q.refetch()} />;
  const { stats, streak } = q.data;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="TÀI KHOẢN"
        title={u?.name}
        description={u?.email}
        action={
          <Link className="hn-cta" to="/settings">
            Cài đặt
          </Link>
        }
      />
      <section className="hn-panel">
        <h2>Hồ sơ học tập</h2>
        {[
          ['Cấp độ', stats.level.label],
          ['Điểm tích lũy', stats.xp + ' XP'],
          ['Chuỗi hiện tại', streak.currentStreak + ' ngày'],
          ['Chuỗi dài nhất', streak.longestStreak + ' ngày'],
          ['Thời gian học', stats.totalMinutes + ' phút'],
        ].map(([k, v]) => (
          <div className="hn-line" key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
        <Link className="hn-cta" to="/statistics">
          Xem thống kê
        </Link>
      </section>
    </div>
  );
}
export function SettingsPage() {
  const { theme, setTheme } = useUiStore();
  const user = useAuthStore((s) => s.user);
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="CÀI ĐẶT"
        title="Không gian học của bạn"
        description="Các tùy chọn giao diện được lưu trên trình duyệt này."
      />
      <div className="hn-choice">
        <section className="hn-panel">
          <h2>Giao diện học viên</h2>
          {(['light', 'dark', 'system'] as const).map((v, i) => (
            <button key={v} aria-pressed={theme === v} onClick={() => setTheme(v)}>
              {['Sáng', 'Tối', 'Theo hệ thống'][i]}
            </button>
          ))}
        </section>
        <section className="hn-panel">
          <h2>{user?.name}</h2>
          <p>{user?.email}</p>
          <Link className="hn-line" to="/profile">
            Hồ sơ học tập →
          </Link>
          <Link className="hn-line" to="/notifications">
            Thông báo →
          </Link>
        </section>
      </div>
    </div>
  );
}
export function NotificationsPage() {
  const q = useMyDashboard();
  if (q.isLoading) return <PageSkeleton />;
  if (!q.data) return <ErrorState retry={() => void q.refetch()} />;
  const { achievements, stats, dailyGoal } = q.data;
  return (
    <div className="page-stack">
      <PageHeader title="Thông báo học tập" description="Lịch ôn và các cột mốc của bạn." />
      <div className="hn-panel">
        <Link className="hn-line" to="/review">
          <Pic id="1f4da" />
          {stats.dueReviews ? stats.dueReviews + ' từ đến hạn ôn' : 'Chưa có từ nào đến hạn ôn'}
        </Link>
        <Link className="hn-line" to="/dashboard">
          <Pic id="23f0" />
          Mục tiêu hôm nay · {dailyGoal.completed}/{dailyGoal.target} phút
        </Link>
        {achievements.map((a) => (
          <div key={a.achievement.title} className="hn-line">
            <Pic id="1f3c6" />
            <div>
              <strong>{a.achievement.title}</strong>
              <p>{a.achievement.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export function NotebookPage() {
  const [filter, setFilter] = useState('');
  const key = 'hanlearn-notes-' + useAuthStore((s) => s.user?.id);
  const [notes, setNotes] = useState<{ title: string; body: string; date: string }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  });
  const [title, setTitle] = useState(''),
    [body, setBody] = useState(''),
    [index, setIndex] = useState(-1),
    [status, setStatus] = useState('');
  function edit(i: number) {
    setIndex(i);
    setTitle(notes[i]?.title || '');
    setBody(notes[i]?.body || '');
    setStatus('');
  }
  return (
    <div className="page-stack personal-notes">
      <PageHeader eyebrow="CÁ NHÂN" title="Sổ tay" description="Ghi chú được lưu riêng cho tài khoản của bạn trên trình duyệt này." />
      <div className="hn-split">
        <form
          className="hn-panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const n = { title: title.trim(), body, date: new Date().toLocaleDateString('vi-VN') };
            const result = index < 0 ? [n, ...notes] : notes.map((v, i) => (i === index ? n : v));
            try {
              localStorage.setItem(key, JSON.stringify(result));
              setNotes(result);
              edit(-1);
              setStatus('Đã lưu ghi chú.');
            } catch {
              setStatus('Không thể lưu. Kiểm tra dung lượng trình duyệt.');
            }
          }}
        >
          <h2>{index < 0 ? 'Ghi chú mới' : 'Chỉnh sửa ghi chú'}</h2>
          <label>
            Tiêu đề
            <input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Nội dung
            <textarea rows={7} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="hn-line">
            <button className="hn-cta" type="submit">
              Lưu ghi chú
            </button>
            <button type="button" onClick={() => edit(-1)}>
              Soạn mới
            </button>
          </div>
          <p role="status">{status}</p>
        </form>
        <section className="hn-panel">
          <h2>Đã lưu · {notes.length}</h2>
          <input type="search" aria-label="Tìm ghi chú" placeholder="Tìm tiêu đề hoặc nội dung…" value={filter} onChange={e => setFilter(e.target.value)} />
          {!notes.length && <p>Ghi lại từ khó hoặc mẫu câu để xem lại ở đây.</p>}
          {notes.length > 0 && !notes.some(n => (n.title + ' ' + n.body).toLowerCase().includes(filter.trim().toLowerCase())) && <p>Không tìm thấy ghi chú phù hợp.</p>}
          {notes.map((n, i) => (n.title + ' ' + n.body).toLowerCase().includes(filter.trim().toLowerCase()) && (
            <button
              className="hn-line"
              aria-pressed={index === i}
              style={{ textAlign: 'left', width: '100%' }}
              key={i}
              onClick={() => edit(i)}
            >
              <div>
                <strong>{n.title}</strong>
                <p>{n.body.slice(0, 95)}</p>
                <small>{n.date}</small>
              </div>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
const norm = (str: string) =>
  str
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f\s]/g, '')
    .replace(/đ/g, 'd');
export function SearchPage() {
  const [search, set] = useState('');
  const navigate = useNavigate();
  const text = norm(search);
  const [page, changePage] = useState(0);
  const {data,isError,refetch} = useTerms<Materials['units'][number] | Materials['deck'][number]>(
    'zh', search, {includeLessons:1, offset:page*24}, !!text);
  const results = data?.items.map(({id,body:w}) => id>=1500
    ? {title: (w as Materials['units'][number]).t, detail:w.z+' · '+w.v,index:id-1500,item:10}
    : {title:w.z,detail:w.p+' · '+w.v,index:Math.floor(id/10),item:id%10}) ?? [];
  return (
    <div className="page-stack">
      <PageHeader title="Tìm kiếm" description="Tra từ và bài học HSK 1–6 theo chữ Hán, pinyin hoặc tiếng Việt." />
      <section className="hn-panel">
        <label>
          Nhập từ khóa
          <input
            autoFocus
            type="search"
            placeholder="Ví dụ: 苹果, píng guǒ, táo…"
            value={search}
            onChange={(e) => { changePage(0); set(e.target.value); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (search) set('');
                else navigate('/dashboard');
              }
            }}
          />
        </label>
        {text && (isError ? <button onClick={() => void refetch()}>Thử lại</button> :
          data ? <p>{data.count} kết quả</p> : <p role="status">Đang tìm…</p>)}
        {text && (data?.count ?? 0)>24 && <div>
          <button disabled={!page} onClick={() => changePage(page-1)}>Trang trước</button>
          <span> Trang {page+1} </span>
          <button disabled={(page+1)*24 >= (data?.count ?? 0)} onClick={() => changePage(page+1)}>Trang sau</button>
        </div>}
        {results.map((r) => {
          const level = starts.findIndex((n) => n > r.index);
          const lesson = r.index - starts[level - 1] + 1;
          return (
            <Link
              key={r.index + '-' + r.item}
              className="hn-line"
              to={'/learn?level=' + level + '&lesson=' + lesson + '&item=' + r.item}
            >
              <div>
                <strong>{r.title}</strong>
                <p>{r.detail}</p>
              </div>
              <b>HSK {level}</b>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
