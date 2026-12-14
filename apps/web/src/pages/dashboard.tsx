import { courses as tracks, read, key as trackKey, worldLessons } from '../worldProgress';
import { levels } from '../courseData';
import { CourseArt } from '../components/courseArt';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Settings } from 'lucide-react';
import { apiGet } from '../api/client';
import { Pic, icons, labels } from '../components/study';
import { ErrorState, PageSkeleton } from '../components/states';
import { ProgressBar } from '../components/ui';
import type { DashboardData } from '../types';
import { useAuthStore } from '../stores/auth.store';

export function useMyDashboard() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: ['dashboard', id], queryFn: () => apiGet<DashboardData>('/dashboard') });
}
export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const query = useMyDashboard();
  if (query.isLoading) return <PageSkeleton />;
  if (!query.data) return <ErrorState retry={() => void query.refetch()} />;
  const { stats, streak, dailyGoal, continueLearning: course, recentLessons, achievements } = query.data;
  const pct = dailyGoal.target
    ? Math.min(100, Math.round((dailyGoal.completed * 100) / dailyGoal.target))
    : 0;
  const key = 'hanlearn-hsk-v1-' + user?.id;
  let last = '',
    saved: Record<string, boolean> = {};
  try {
    last = localStorage.getItem(key + '-last') || '';
    saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    /* no local progress */
  }
  const resume = last.startsWith('/hoc?') && new URLSearchParams(last.split('?')[1]).get('lesson') !== '0';
  const q = new URLSearchParams(last.split('?')[1]);
  const next = course?.nextLesson
    ? '/lessons/' + course.nextLesson.id
    : course
      ? '/courses/' + course.course.slug
      : '/hoc?level=1&lesson=1';
  const title = resume
    ? 'HSK ' + q.get('level') + ' · Bài ' + q.get('lesson')
    : course?.nextLesson?.title || course?.course.title || 'HSK 1 · Bài 1';
  const metrics = [
    [
      'Chuỗi học',
      streak.currentStreak + ' ngày',
      'Kỷ lục ' + streak.longestStreak + ' ngày',
      '1f525',
      '/statistics',
    ],
    [
      'Điểm tích lũy',
      stats.xp.toLocaleString('vi-VN') + ' XP',
      'Cấp ' + stats.level.number,
      '1f31f',
      '/leaderboard',
    ],
    ['Từ đã học', String(stats.learnedCount), stats.vocabularyCount + ' từ theo dõi', '1f4da', '/vocabulary'],
    ['Thời gian', stats.totalMinutes + ' phút', 'Tổng thời gian học', '23f0', '/statistics'],
  ];
  const activity = Object.keys(saved).filter((k) => saved[k] && /^\d+-[1-4]-\d+$/.test(k));
  return (
    <div className="hn-board">
      <div className="hn-greet">
        <div>
          <small>
            {new Date().toLocaleDateString('vi-VN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </small>
          <h1>Chào {user?.name || 'bạn'}!</h1>
        </div>
        <Link to="/settings">
          <Settings size={17} /> Cài đặt
        </Link>
      </div>
      <nav aria-label="Lộ trình ngôn ngữ" className="track-links">
        <Link to="/tieng-trung">Tiếng Trung · HSK</Link>
        {(['ja','en','ko'] as const).map(lang=>{
          const track=read(trackKey(user?.id||'guest',lang));
          const done=Object.values(track.scores).filter(n=>n===6).length;
          return <Link key={lang} to={tracks[lang][2]}>{tracks[lang][0]} · {done}/{worldLessons}</Link>
        })}
      </nav>
      <div className="hn-split">
        <section className="hn-hero">
          <div>
            <small>{resume || course ? 'HỌC TIẾP' : 'BẮT ĐẦU HỌC'}</small>
            <h2>{title}</h2>
            <p>
              {resume
                ? 'Tiếp tục từ lần học trên trình duyệt này.'
                : course
                  ? course.course.title
                  : 'Làm quen với 10 từ đầu tiên và luyện 4 kỹ năng.'}
            </p>
            <Link className="hn-cta" to={resume ? last : next}>
              {resume || course ? 'Tiếp tục học' : 'Vào bài đầu tiên'} <ArrowRight size={17} />
            </Link>
          </div>
          {!resume && course ? (
            <CourseArt course={course.course} />
          ) : (
            <img
              alt=""
              width="800"
              height="400"
              src={
                '/course-media/level-' +
                (levels.find((n) => n === Number(q.get('level'))) || 1) +
                '.webp'
              }
            />
          )}
        </section>
        <section className="hn-panel hn-goal">
          <small>MỤC TIÊU HÔM NAY</small>
          <h2>
            {dailyGoal.completed} / {dailyGoal.target} phút
          </h2>
          <ProgressBar value={pct} />
          <p>
            {pct >= 100
              ? 'Bạn đã đạt mục tiêu!'
              : 'Còn ' + Math.max(0, dailyGoal.target - dailyGoal.completed) + ' phút để đạt mục tiêu.'}
          </p>
          <Link to="/review">
            Ôn flashcard · {stats.dueReviews} từ đến hạn <ChevronRight size={17} />
          </Link>
        </section>
      </div>
      <div className="hn-metrics">
        {metrics.map(([label, value, desc, pic, url]) => (
          <Link to={url} key={label}>
            <Pic id={pic} size={34} />
            <span>{label}</span>
            <strong>{value}</strong>
            <p>{desc}</p>
          </Link>
        ))}
      </div>
      <div className="hn-split">
        <div className="hn-stack">
          <section className="hn-panel">
            <h2>
              Luyện tập{' '}
              <Link to="/hoc">
                Học HSK <ArrowRight size={16} />
              </Link>
            </h2>
            <div className="hn-shortcuts">
              {labels.map((s, i) => (
                <Link key={s} to={['/vocabulary', '/listening', '/speaking', '/reading', '/writing'][i]}>
                  <Pic id={icons[i]} size={36} />
                  {s}
                </Link>
              ))}
            </div>
          </section>
          <section className="hn-panel">
            <h2>
              Khóa học của bạn{' '}
              <Link to="/courses">
                Thư viện <ArrowRight size={16} />
              </Link>
            </h2>
            {course && (
              <Link className="hn-line" to={next}>
                <CourseArt className="ex-thumb" course={course.course} />
                <div>
                  <strong>{course.course.title}</strong>
                  <p>{course.nextLesson?.title || 'Xem khóa học'}</p>
                </div>
                <b>{course.progress}%</b>
              </Link>
            )}
            {recentLessons.map(({ lesson, progressPct }) => (
              <Link className="hn-line" key={lesson.id} to={'/lessons/' + lesson.id}>
                <Pic id="1f4d6" />
                <div>
                  <strong>{lesson.title}</strong>
                  <p>
                    {lesson.module.course.title} · {lesson.durationMinutes} phút
                  </p>
                </div>
                <b>{progressPct}%</b>
              </Link>
            ))}
            {!course && !recentLessons.length && (
              <Link className="hn-line" to="/courses">
                <Pic id="1f331" />
                Chọn khóa học đầu tiên <ChevronRight />
              </Link>
            )}
          </section>
        </div>
        <div className="hn-stack">
          <section className="hn-panel">
            <h2>Hoạt động HSK</h2>
            <p>Số mục đã luyện trên trình duyệt này</p>
            {labels.slice(1).map((name, i) => (
              <Link
                key={name}
                className="hn-line"
                to={'/hoc?mode=' + ['listening', 'speaking', 'reading', 'writing'][i]}
              >
                <Pic id={icons[i + 1]} size={23} />
                {name}
                <b>{activity.filter((k) => k.split('-')[1] === String(i + 1)).length}</b>
              </Link>
            ))}
          </section>
          <section className="hn-panel">
            <h2>Huy hiệu</h2>
            {achievements.length ? (
              achievements.map(({ achievement: a }) => (
                <div key={a.title} className="hn-line">
                  <Pic id="1f3c6" />
                  <div>
                    <strong>{a.title}</strong>
                    <p>{a.description}</p>
                  </div>
                </div>
              ))
            ) : (
              <p>Hoàn thành bài học để mở khóa huy hiệu đầu tiên.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
