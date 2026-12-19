import { useQuery } from '@tanstack/react-query';
import { BarChart3, BookOpenCheck, CalendarDays, ChevronRight, Goal, Zap } from 'lucide-react';
import { codes, courses } from '../study/worldProgress';
import { Link, useSearchParams } from 'react-router-dom';
import { apiGet } from '../../api/client';
import { PageHeader } from '../../components/layout';
import { ErrorState, PageSkeleton } from '../../components/states';
import { Badge, Card, ProgressBar, SectionHeading } from '../../components/ui';

interface Statistics { totals: { totalMinutes: number; completedLessons: number; vocabulary: number; activeCourses: number }; weeklyActivity: Array<{ date: string; minutes: number }>; skillScores: Array<{ skill: string; score: number }>; courseProgress: Array<{ course: { title: string; coverColor: string }; progressPct: number; status: string }> }

export function StatisticsPage() { const query = useQuery({ queryKey: ['statistics'], queryFn: () => apiGet<Statistics>('/statistics') }); if (query.isLoading) return <PageSkeleton />; if (query.isError || !query.data) return <ErrorState retry={() => void query.refetch()} />; const data = query.data; const maxMinutes = Math.max(...data.weeklyActivity.map((day) => day.minutes), 30); return <div className="page-stack statistics-page"><PageHeader eyebrow="CÁ NHÂN" title="Tiến độ học tập" description="Theo dõi thói quen, kỹ năng và những cột mốc bạn đã tạo ra." action={<div className="period-select"><CalendarDays size={15} /> 7 ngày gần nhất</div>} /><div className="stats-grid progress-stats"><ProgressStat icon={<BookOpenCheck size={20} />} label="Bài đã hoàn thành" value={String(data.totals.completedLessons)} helper="Tất cả thời gian" tone="purple" /><ProgressStat icon={<Zap size={20} />} label="Từ vựng đã học" value={String(data.totals.vocabulary)} helper="Đang theo dõi" tone="orange" /><ProgressStat icon={<BarChart3 size={20} />} label="Phút học" value={String(data.totals.totalMinutes)} helper="Tổng thời gian" tone="green" /><ProgressStat icon={<Goal size={20} />} label="Khóa học đang học" value={String(data.totals.activeCourses)} helper="Đang tiến hành" tone="red" /></div><div className="analytics-grid"><Card className="activity-chart-card"><div className="chart-heading"><div><div className="card-overline">HOẠT ĐỘNG HÀNG TUẦN</div><h2>Nhịp học của bạn</h2></div><Badge tone="green">{data.weeklyActivity.reduce((n,d)=>n+d.minutes,0)} phút trong 7 ngày</Badge></div><div className="activity-chart"><div className="chart-y-axis"><span>{maxMinutes}</span><span>{Math.round(maxMinutes*2/3)}</span><span>{Math.round(maxMinutes/3)}</span><span>0</span></div><div className="chart-area"><div className="chart-grid-lines"><i /><i /><i /><i /></div><div className="chart-columns">{data.weeklyActivity.map((day) => <div className="chart-column" key={day.date}><span title={day.date + " · " + day.minutes + " phút"} className="column-value" style={{ height: `${(day.minutes / maxMinutes) * 100}%` }} /><small>{new Date(`${day.date}T12:00:00`).toLocaleDateString('vi-VN', { weekday: 'short' }).replace('.', '')}</small></div>)}</div></div></div><div className="chart-footer"><span><i className="legend-dot" /> Số phút học</span><strong>{data.totals.totalMinutes} phút tổng</strong></div></Card><Card className="skill-score-card"><div className="card-overline">ĐIỂM KỸ NĂNG</div><h2>Điểm theo kỹ năng</h2><div className="skill-score-list">{data.skillScores.map((score) => <div className="skill-score" key={score.skill}><div><span>{score.skill}</span><strong>{score.score}</strong></div><ProgressBar value={score.score} color={score.skill === 'Nghe' ? '#E53935' : score.skill === 'Nói' ? '#F97316' : score.skill === 'Đọc' ? '#8B5CF6' : '#2F9E73'} /></div>)}</div></Card></div><section><SectionHeading eyebrow="LỘ TRÌNH CỦA BẠN" title="Các khóa học đang theo dõi" /><div className="progress-course-list">{data.courseProgress.length ? data.courseProgress.map((course) => <Card className="progress-course" key={course.course.title}><span className="progress-course-dot" style={{ background: course.course.coverColor }} /><div><h3>{course.course.title}</h3><ProgressBar value={course.progressPct} color={course.course.coverColor} /></div><strong>{course.progressPct}%</strong><Link to="/courses"><ChevronRight size={17} /></Link></Card>) : <Card><p className="muted-copy">Bạn chưa có khóa học đang theo dõi.</p></Card>}</div></section></div>; }

function ProgressStat({ icon, label, value, helper, tone }: { icon: React.ReactNode; label: string; value: string; helper: string; tone: string }) { return <Card className="stat-card"><span className={`stat-icon stat-${tone}`}>{icon}</span><div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><small className="stat-helper">{helper}</small></div></Card>; }

export {ProfilePage} from './member'

export function LeaderboardPage() {
  const [params, setParams] = useSearchParams();
  const lang = codes.find(code => code === params.get('lang')) ?? 'zh';
  const [label, , href] = courses[lang];
  const q = useQuery({
    queryKey: ['leaderboard', lang],
    queryFn: () => apiGet<Array<{rank: number; name: string; xp: number}>>('/leaderboard', { lang }),
  });
  return (
    <div className="page-stack">
      <PageHeader eyebrow="CÁ NHÂN" title="Bảng xếp hạng"
        description="Mỗi hoạt động luyện tập hoàn thành được 1 điểm. Luyện lại cùng hoạt động không cộng thêm điểm." />
      <nav className="rank-languages" aria-label="Xếp hạng theo ngôn ngữ">
        {codes.map(code => (
          <button key={code} aria-pressed={lang === code} onClick={() => setParams({ lang: code })}>
            {courses[code][0]}<small lang={code}>{courses[code][1]}</small>
          </button>
        ))}
      </nav>
      <section className="hn-panel rank-panel" aria-live="polite">
        <h2>{label}<Link to={href}>Vào học <ChevronRight size={16} /></Link></h2>
        {q.isLoading ? <PageSkeleton /> : !q.data ? <ErrorState retry={() => void q.refetch()} /> :
          q.data.length ? (
            <table>
              <caption>20 học viên dẫn đầu theo điểm luyện tập tích lũy</caption>
              <thead><tr><th>Hạng</th><th>Học viên</th><th>Điểm</th></tr></thead>
              <tbody>{q.data.map((entry, index) => (
                <tr key={index}>
                  <td><strong data-rank={entry.rank}>{entry.rank}</strong></td>
                  <td>{entry.name}</td>
                  <td>{entry.xp.toLocaleString('vi-VN')}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : <p>Chưa có điểm cho {label.toLowerCase()}. Hoàn thành một thẻ luyện tập để tham gia.</p>}
      </section>
    </div>
  );
}
