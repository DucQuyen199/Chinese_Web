import { levels, starts } from '../courseData';
import type { CSSProperties } from 'react';
import {
  courses,
  codes,
  key as worldKey,
  read,
  worldLessons,
  worldLevels,
  levelOfStage,
  levelLabel,
} from '../worldProgress';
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

const darkAccent = { zh: '#e0735f', ja: '#d9689a', en: '#5f94dc', ko: '#2f9d89' } as const;
type Code = (typeof codes)[number];
type Track = {
  code: Code;
  level: string;
  done: number;
  total: number;
  started: boolean;
  lesson: number;
  to: string;
  image: string;
};

/** Progress in each language the account studies, read from the copy synced into this browser. */
function languageTracks(user: string, saved: Record<string, boolean>, last: string, resume: boolean): Track[] {
  return codes.map((code) => {
    if (code === 'zh') {
      // An HSK lesson is finished once all 44 activities (4 skills × 11 items) are done.
      const items = new Map<string, number>();
      for (const k of Object.keys(saved))
        if (saved[k] && /^\d+-[1-4]-\d+$/.test(k)) {
          const unit = k.split('-')[0];
          items.set(unit, (items.get(unit) || 0) + 1);
        }
      const q = new URLSearchParams(last.split('?')[1]);
      const level = levels.find((n) => n === Number(q.get('level'))) || 1;
      return {
        code,
        level: 'HSK ' + level,
        done: [...items.values()].filter((n) => n >= 44).length,
        total: starts[starts.length - 1],
        started: resume || items.size > 0,
        lesson: resume ? Number(q.get('lesson')) || 1 : 1,
        to: resume ? last : '/learn?level=1&lesson=1',
        image: '/course-media/level-' + level + '.webp',
      };
    }
    const state = read(worldKey(user, code));
    const done = Object.values(state.scores).filter((n) => n === 6).length;
    const first = Array.from({ length: worldLessons }, (_, j) => j).find((j) => state.scores[j] !== 6) ?? 0;
    const next =
      state.last !== undefined && state.last < worldLessons && state.scores[state.last] !== 6 ? state.last : first;
    const index = levelOfStage(code, Math.floor(next / 6));
    return {
      code,
      level: levelLabel(code, worldLevels[code][index]),
      done,
      total: worldLessons,
      started:
        state.last !== undefined ||
        Object.keys(state.scores).length > 0 ||
        !!state.skills?.length ||
        state.saved.length > 0,
      lesson: next + 1,
      to: courses[code][2] + '/lessons/' + (next + 1),
      image: '/course-media/' + code + '-' + (index + 1) + '.webp',
    };
  });
}
const tint = (code: Code) => ({ '--lang': courses[code][3], '--lang-dark': darkAccent[code] }) as CSSProperties;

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
    last = localStorage.getItem(key + '-last')?.replace(/^\/hoc\?/, '/learn?') || '';
    saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    /* no local progress */
  }
  const resume = last.startsWith('/learn?') && new URLSearchParams(last.split('?')[1]).get('lesson') !== '0';
  const q = new URLSearchParams(last.split('?')[1]);
  const tracks = languageTracks(user?.id || 'guest', saved, last, resume);
  const studying = tracks
    .filter((t) => t.started)
    .sort((a, b) => b.done - a.done || Number(a.code !== 'zh') - Number(b.code !== 'zh'));
  // With no Chinese progress, the hero continues the language this learner actually studies.
  const other = !resume && !course ? studying.find((t) => t.code !== 'zh') : undefined;
  const next = course?.nextLesson
    ? '/lessons/' + course.nextLesson.id
    : course
      ? '/courses/' + course.course.slug
      : '/learn?level=1&lesson=1';
  const title = other
    ? courses[other.code][0] + ' · Bài ' + other.lesson
    : resume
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
      <div className="hn-split">
        <section className="hn-hero">
          <div>
            <small>{other || resume || course ? 'HỌC TIẾP' : 'BẮT ĐẦU HỌC'}</small>
            <h2>{title}</h2>
            <p>
              {other
                ? other.level + ' · ' + other.done + '/' + other.total + ' bài đã hoàn thành'
                : resume
                  ? 'Tiếp tục từ lần học gần nhất.'
                  : course
                    ? course.course.title
                    : 'Làm quen với 10 từ đầu tiên và luyện 4 kỹ năng.'}
            </p>
            <Link className="hn-cta" to={other ? other.to : resume ? last : next}>
              {other || resume || course ? 'Tiếp tục học' : 'Vào bài đầu tiên'} <ArrowRight size={17} />
            </Link>
          </div>
          {other ? (
            <img alt="" width="768" height="384" src={other.image} />
          ) : !resume && course ? (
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
      <section className="hn-panel">
        <h2>
          Ngôn ngữ của bạn{' '}
          <Link to="/home#languages">
            Tất cả ngôn ngữ <ArrowRight size={16} />
          </Link>
        </h2>
        <div className="hn-langs">
          {[...studying, ...tracks.filter((t) => !t.started)].map((t) => {
            const [name, native, , , , , summary] = courses[t.code];
            return (
              <Link key={t.code} to={t.to} style={tint(t.code)}>
                <small lang={t.code}>{native}</small>
                <strong>{name}</strong>
                <p>{t.started ? t.level + ' · ' + t.done + '/' + t.total + ' bài xong' : summary}</p>
                <ProgressBar value={(t.done * 100) / t.total} color="var(--lang)" />
                <span>
                  {t.started ? 'Học tiếp bài ' + t.lesson : 'Bắt đầu học'} <ChevronRight size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      <div className="hn-split">
        <div className="hn-stack">
          <section className="hn-panel">
            <h2>
              Luyện tập{' '}
              <Link to="/learn">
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
                to={'/learn?mode=' + ['listening', 'speaking', 'reading', 'writing'][i]}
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
