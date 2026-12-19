import { preferenceKey, rememberLanguage, courseList, currentCourse, rememberCourse, storageKey, coursePosition, chinesePosition } from '../study/courseScope';
import { lessons } from '../../data/studyIndex.json';
import { courses, codes, read } from '../study/worldProgress';
import { languageBits, useLanguages } from '../study/accountProgress';
import { useState, type CSSProperties } from 'react';
import { CourseArt } from '../catalog/components/courseArt';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Settings } from 'lucide-react';
import { apiGet } from '../../api/client';
import { Pic, icons, labels } from '../../components/study';
import { ErrorState, PageSkeleton } from '../../components/states';
import { ProgressBar } from '../../components/ui';
import type { DashboardData } from '../../types';
import { useAuthStore } from '../../stores/auth.store';

const darkAccent = { zh: '#e0735f', ja: '#d9689a', en: '#5f94dc', ko: '#2f9d89' } as const;
type Code = (typeof codes)[number];
type Track = {
  code: Code;
  index: number;
  outline: string;
  level: string;
  done: number;
  total: number;
  started: boolean;
  lesson: number;
  to: string;
  image: string;
  activity: number[];
};

const skillPaths = ['vocabulary', 'listening', 'speaking', 'reading', 'writing'];
const modes = ['hoc', 'nghe', 'noi', 'doc', 'viet', 'thi'];

function preferredLanguage(user: string) {
  try {
    const value = localStorage.getItem(preferenceKey(user));
    return codes.find(code => code === value);
  } catch { return undefined; }
}

/** Progress in each language the account studies, read from the copy synced into this browser. */
function languageTracks(user: string, saved: Record<string, boolean>): Track[] {
  return codes.map(code => {
    const storage = storageKey(user, code);
    const state = read(storage);
    const index = currentCourse(storage, code, state.last);
    const { label: level, start, end } = courseList(code)[index];
    const total = end - start;
    const base = courses[code][2];
    if (code === 'zh') {
      const activity = [0, 0, 0, 0];
      const items = Array<number>(total).fill(0);
      for (const [k, passed] of Object.entries(saved)) {
        const [unit, skill] = k.split('-').map(Number);
        if (passed && /^\d+-[1-4]-\d+$/.test(k) && unit >= start && unit < end) {
          activity[skill - 1]++;
          items[unit - start]++;
        }
      }
      const last = chinesePosition(storage, index);
      const prev = Number(new URLSearchParams(last.split('?')[1]).get('lesson'));
      const resume = !!last && items[prev - 1] < 44;
      const lesson = resume ? prev : Math.max(0, items.findIndex(n => n < 44)) + 1;
      const outline = '/learn?level=' + (index + 1);
      return { code, index, level, total, activity, outline, lesson,
        done: items.filter(n => n >= 44).length, started: !!last || items.some(Boolean),
        to: resume ? last : outline + '&lesson=' + lesson,
        image: '/course-media/level-' + (index + 1) + '.webp' };
    }
    const { next, mode, step, resume } = coursePosition(storage, code, index, state);
    const ids = new Set(lessons.slice(start, end).flatMap(l => l.ids));
    const activity = modes.slice(1, 5).map(m =>
      (state.skills || []).filter(k => k.startsWith(m + '-') && ids.has(Number(k.split('-')[1]))).length
    );
    const done = lessons.slice(start, end).filter((_, i) => state.scores[start + i] === 6).length;
    const route = mode === 'thi' ? 'quiz' : skillPaths[modes.indexOf(mode || '')] || 'lessons';
    return { code, index, level, total, done, activity, lesson: next + 1,
      outline: base + '?stage=' + (Math.floor(next / 6) + 1),
      started: resume || done > 0 || activity.some(Boolean),
      to: base + '/' + route + '/' + (next + 1) + (step ? '?card=' + step : ''),
      image: '/course-media/' + code + '-' + (index + 1) + '.webp' };
  });
}
const tint = (code: Code) => ({ '--lang': courses[code][3], '--lang-dark': darkAccent[code] }) as CSSProperties;

export function useMyDashboard() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: ['dashboard', id], queryFn: () => apiGet<DashboardData>('/dashboard') });
}
export function DashboardPage() {
  const { mask, save } = useLanguages();
  const user = useAuthStore((s) => s.user);
  const query = useMyDashboard();
  const userId = user?.id || 'guest';
  const [choice, setChoice] = useState<Code | undefined>(() => preferredLanguage(userId));
  function select(code: Code) {
    setChoice(code);
    rememberLanguage(userId, code);
  }
  const [, refreshCourses] = useState(0);
  if (query.isLoading) return <PageSkeleton />;
  if (!query.data) return <ErrorState retry={() => void query.refetch()} />;
  const { stats, streak, dailyGoal, continueLearning: course, recentLessons, achievements } = query.data;
  const pct = dailyGoal.target
    ? Math.min(100, Math.round((dailyGoal.completed * 100) / dailyGoal.target))
    : 0;
  const key = 'hanlearn-hsk-v1-' + user?.id;
  let saved: Record<string, boolean> = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { /* offline */ }
  const tracks = languageTracks(userId, saved);
  const studying = tracks
    .filter((t) => t.started)
    .sort((a, b) => b.done - a.done || Number(a.code !== 'zh') - Number(b.code !== 'zh'));
  const selected = choice ?? studying.find(t => mask & languageBits[t.code])?.code
    ?? codes.find(code => mask & languageBits[code]) ?? 'zh';
  const track = tracks.find(t => t.code === selected)!;
  const [name, , base] = courses[selected];
  const other = selected !== 'zh' ? track : undefined;
  const practice = skillPaths.map((path, i) => other
    ? base + '/' + path + '/' + track.lesson
    : track.outline + '&lesson=' + track.lesson + '&mode=' + (i === 0 ? 'words' : path));
  const next = course?.nextLesson
    ? '/lessons/' + course.nextLesson.id
    : course
      ? '/courses/' + course.course.slug
      : '/learn?level=1&lesson=1';
  const metrics: [string, string, string, string, string][] = [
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
    ['Bài đã học', String(track.done), track.level + ' · ' + track.total + ' bài', '1f4da', track.outline],
    ['Thời gian', stats.totalMinutes + ' phút', 'Tổng thời gian học', '23f0', '/statistics'],
  ];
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
      <div className="hn-language-picker" role="group" aria-label="Chọn ngôn ngữ học">
        {tracks.map(t => (
          <div className="hn-language-option" key={t.code}>
          <button type="button" style={tint(t.code)} aria-pressed={selected === t.code}
            onClick={() => select(t.code)}>
            <span lang={t.code}>{courses[t.code][1]}</span>
            <strong>{courses[t.code][0]}</strong>
            <small>{t.level} · {t.done}/{t.total} bài</small>
          </button>
          <label title="Hiển thị trong thanh bên">
            <input type="checkbox" checked={!!(mask & languageBits[t.code])}
              aria-label={'Hiển thị ' + courses[t.code][0] + ' trong thanh bên'}
              onChange={() => save(mask ^ languageBits[t.code])} />
          </label>
          </div>
        ))}
      </div>
      <section className="hn-panel hn-course-picker">
        <h2>Chọn khóa học · {name}</h2>
        <div role="group" aria-label="Khóa học">
          {courseList(selected).map((c, i) => (
            <button key={c.label} type="button" aria-pressed={track.index === i}
              onClick={() => {
                rememberCourse(storageKey(userId, selected), i);
                select(selected);
                refreshCourses(n => n + 1);
              }}>
              <strong>{c.label}</strong>
              <span>{c.end - c.start} bài</span>
            </button>
          ))}
        </div>
      </section>
      <div className="hn-split">
        <section className="hn-hero" aria-live="polite">
          <div>
            <small>{name} · {track.level}</small>
            <h2>Bài {track.lesson}{other ? ' · ' + lessons[track.lesson - 1].title : ''}</h2>
            <p>{track.done}/{track.total} bài đã hoàn thành</p>
            <Link className="hn-cta" to={track.to}>
              {track.done === track.total ? 'Ôn lại khóa học' : track.started ? 'Tiếp tục học' : 'Bắt đầu học'} <ArrowRight size={17} />
            </Link>
          </div>
          <img alt="" width="768" height="384" src={track.image} />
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
          <Link to={other ? base + '/review' : track.outline + '&scene=1'}>
            {'Ôn tập ' + track.level} <ChevronRight size={17} />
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
              Luyện tập · {track.level}
              <Link to={track.outline}>
                Lộ trình <ArrowRight size={16} />
              </Link>
            </h2>
            <div className="hn-shortcuts">
              {labels.map((s, i) => (
                <Link key={s} to={practice[i]}>
                  <Pic id={icons[i]} size={36} />
                  {s}
                </Link>
              ))}
            </div>
          </section>
          <section className="hn-panel">
            <h2>
              Khóa học của bạn{' '}
              <Link to="/home#languages">
                Thư viện <ArrowRight size={16} />
              </Link>
            </h2>
            {[track, ...tracks.filter(t => t.code !== selected)].map(t => (
              <Link key={t.code} className="hn-line" to={t.to}>
                <img className="ex-thumb" src={t.image} alt="" width="64" height="44" />
                <div>
                  <strong>{courses[t.code][0]} · {t.level}</strong>
                  <p>{t.started ? 'Học tiếp bài ' + t.lesson : 'Bắt đầu học'} · {t.done}/{t.total} bài</p>
                  <ProgressBar value={t.done * 100 / t.total} color={courses[t.code][3]} />
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
            {!other && course && (
              <Link className="hn-line" to={next}>
                <CourseArt className="ex-thumb" course={course.course} />
                <div>
                  <strong>{course.course.title}</strong>
                  <p>{course.nextLesson?.title || 'Xem khóa học'}</p>
                </div>
                <b>{course.progress}%</b>
              </Link>
            )}
            {!other && recentLessons.map(({ lesson, progressPct }) => (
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

          </section>
        </div>
        <div className="hn-stack">
          <section className="hn-panel">
            <h2>Hoạt động · {track.level}</h2>
            <p>Số mục đã luyện trên trình duyệt này</p>
            {labels.slice(1).map((name, i) => (
              <Link
                key={name}
                className="hn-line"
                to={practice[i + 1]}
              >
                <Pic id={icons[i + 1]} size={23} />
                {name}
                <b>{track.activity[i]}</b>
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
