import { rememberLanguage, currentCourse, rememberCourse, courseList, coursePosition } from './courseScope';
import { ReadCheck, ReadPassage } from './components/readCheck';
import { matchesAnswer } from './grading';
import { SituationList } from '../catalog/components/situationList';
import { CatalogLinks, CatalogSections } from '../catalog/components/catalogSections';
import { useStudy, useTerms, type Card, type WorldLesson, type Results } from './studyData';
import { Translator } from '../dictionary/translate';
import { StudyFooter, Pic } from '../../components/study';
import { ProgressBar } from '../../components/ui';
import { storeWorld, useSyncStatus } from './accountProgress';
import { DictionaryPage } from './worldDictionary';
import { useEffect, useState, useRef, type CSSProperties } from 'react';
import { Link, Navigate, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Bookmark,
  Volume2,
  Headphones,
  BookOpen,
  Mic,
  PenLine,
  CheckCircle2,
  RotateCcw,
  Search,
  Flame,
  Target,
} from 'lucide-react';
import { Listen } from './components/Listen';
import { SiteHeader } from '../../components/navigation/navigation';
import { useAuthStore } from '../../stores/auth.store';
import { playVoice, sampleRate, slowRate } from './mandarin';
import { RecordVoice } from './practice';
import { lessons } from '../../data/studyIndex.json';
import { usePreview, useGreetings, type AlphabetData } from './studyData';
import { LessonExchange, LessonPicker, SkillTabs } from './components/LessonTools';
import './world.css';
import './academy.css';
import { HomeIntro, HomeGuide } from '../catalog/home';

import { courses, codes, read, key, worldLevels, levelOfStage, levelLabel, type Lang, type State } from './worldProgress';
const owner = new Map<number, number>();
lessons.forEach((l, j) => [...l.ids, ...l.extra].forEach(id => owner.set(id, j)));
const lessonOf = (id: number) => owner.get(id) ?? -1;
const roman = (card: Card, lang: Lang) => (lang === 'ja' ? card.jp : lang === 'ko' ? card.kr : '');
const clean = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, '');
const darkAccent = { zh: '#e0735f', ja: '#d9689a', en: '#5f94dc', ko: '#2f9d89' } as const;
const style = (c: keyof typeof courses) =>
  ({ '--accent': courses[c][3], '--tint': courses[c][4], '--accent-dark': darkAccent[c] }) as CSSProperties;
function Art({ lang }: { lang: keyof typeof courses }) {
  return (
    <svg className="wl-art" viewBox="0 0 280 140" aria-hidden="true">
      <circle cx="206" cy="45" r="30" fill="#fff9df" />
      <path
        fill="white"
        opacity=".75"
        d="M18 52q2-9 14-9 10-24 28-7 16-1 20 16ZM170 72q5-8 14-7 11-17 23-4 14-3 20 11Z"
      />
      <path fill="currentColor" opacity=".2" d="M0 90Q70 44 128 88T280 68V140H0Z" />
      {lang === 'ja' ? (
        <>
          <path fill="currentColor" opacity=".54" d="M36 125Q100 86 126 40H151Q175 81 249 125Z" />
          <path fill="white" d="M105 70L126 40H151L173 70L151 61L144 73L132 61L119 71L119 63Z" />
          <path
            fill="currentColor"
            d="M54 82H62V133H54ZM93 82H101V133H93ZM41 87H114V93H41ZM74 77H81V89H74ZM34 67Q77 75 121 67L116 77H40Z"
          />
        </>
      ) : lang === 'en' ? (
        <>
          <path
            fill="currentColor"
            opacity=".55"
            d="M0 135V98H26V68H41V110H57V61H78V110H97V80H129V109H186V70H196V46H211V103H244V88H280V140Z"
          />
          <path
            fill="currentColor"
            d="M70 134V54H68L84 21L100 54H98V134ZM83 25V9H85V25ZM101 112V87H169V112Z"
          />
          <circle cx="84" cy="67" r="10" fill="white" />
          <path stroke="currentColor" strokeWidth="2" fill="none" d="M84 60V67L89 70" />
          {[0, 1, 2, 3, 4].map((n) => (
            <rect key={n} x={107 + n * 13} y="93" width="6" height="13" fill="#fff4d4" />
          ))}
        </>
      ) : lang === 'ko' ? (
        <>
          <path fill="currentColor" opacity=".48" d="M0 116L60 68L93 88L148 53L235 121Z" />
          <path
            fill="currentColor"
            d="M143 123L147 50H152L156 123ZM138 51L135 32H164L161 51ZM147 32L149 6H151L153 32ZM51 124V95H116V124ZM29 88Q61 89 83 70Q106 89 137 88L124 97H42Z"
          />
          <path stroke="#fff9df" strokeWidth="4" d="M138 40H161M62 101V118M79 101V118M96 101V118" />
        </>
      ) : (
        <>
          <path fill="currentColor" opacity=".45" d="M0 105L41 79L89 96L190 58L280 104V137H0Z" />
          {[0, 1, 2].map((i) => (
            <g key={i} fill="currentColor" transform={'translate(110 ' + (50 + i * 25) + ')'}>
              <rect x={-22 - i * 5} width={44 + 10 * i} height="28" />
              <path
                d={
                  'M-' +
                  (46 + i * 8) +
                  ' -1 Q-18 -3 0 -22 Q18 -3 ' +
                  (46 + i * 8) +
                  ' -1 L' +
                  (38 + i * 8) +
                  ' 6 H-' +
                  (38 + i * 8) +
                  'Z'
                }
              />
              <path stroke="#fff1cb" strokeWidth="4" d="M-13 10V21M0 10V21M13 10V21" />
            </g>
          ))}
          <path stroke="currentColor" strokeWidth="3" d="M110 14V36" />
        </>
      )}
      <path fill="currentColor" d="M0 110Q58 131 139 115T280 109V140H0Z" />
      <path fill="white" opacity=".4" d="M0 126Q60 117 120 130T280 121V140H0Z" />
    </svg>
  );
}
function Home({ user }: { user: string }) {
  const [sample, choose] = useState(1);
  const {data:greetings} = useGreetings();
  const preview = usePreview<{home:Card[];chinese:string[]}>('home');
  const {home=[], chinese=[]} = preview.data ?? {};
  const phrase = home[sample];
  return (
    <main className="wl-home">
      <HomeIntro member={user !== 'guest'} />
      <h2 id="languages">Bạn muốn học tiếng gì?</h2>
      <div className="wl-choices">
        {codes.map((c) => {
          const [name, native, href, , , , summary] = courses[c];
          const state = read(key(user, c));
          const done = Object.values(state.scores).filter((n) => n === 6).length;
          return (
            <Link to={href} key={c} style={style(c)}>
              <Art lang={c} />
              <div>
                <small lang={c}>{native}</small>
                <h3>{name}</h3>
                <p>{summary} · 24 bài giao tiếp bổ sung</p>
                <strong>
                  {done ? done + ' bài đã xong' : 'Xem lộ trình'} <ArrowRight size={18} />
                </strong>
              </div>
              <span lang={c}>{greetings?.[c][0] ?? native}</span>
            </Link>
          );
        })}
      </div>
      {preview.isError && <button onClick={() => void preview.refetch()}>Tải lại câu mẫu</button>}
      {phrase && <section className="wl-sample" id="listen">
        <h2>Một câu, bốn cách nói</h2>
        <p>Chọn một câu tiếng Việt rồi bấm vào loa để nghe cách nói trong từng ngôn ngữ.</p>
        <fieldset className="home-samples" aria-label="Chọn câu nghe mẫu">
          {home.map((card, i) => (
            <button key={card.id} aria-pressed={i === sample} onClick={() => choose(i)}>{card.vi}</button>
          ))}
        </fieldset>
        <div key={sample} aria-live="polite">
          {codes.map((c) => (
            <div key={c} style={style(c)}>
              <small>{courses[c][0]}</small>
              <strong lang={c}>{c === 'zh' ? chinese[sample] : phrase[c]}</strong>
              {c === 'zh' ? <Listen text={chinese[sample]} compact /> : <AudioButton lang={c} card={phrase} />}
            </div>
          ))}
        </div>
      </section>}
      <HomeGuide member={user !== 'guest'} />
    </main>
  );
}

function AudioButton({ lang, card, slow = false }: { lang: Lang; card: Record<Lang, string> & { id: number } | { id: number; letter: string; example: string }; slow?: boolean }) {
  const [status, set] = useState('idle');
  const stop = useRef<() => void>();
  useEffect(() => () => stop.current?.(), [card.id, lang]);
  function play() {
    if (status === 'playing' || status === 'waiting') {
      stop.current?.();
      return;
    }
    const text = 'letter' in card
      ? lang === 'en' ? card.letter + ' is for ' + card.example + '.' : card.example
      : card[lang];
    stop.current = playVoice(text, lang, slow ? slowRate : sampleRate, set);
  }
  const label = status === 'waiting' ? 'Đang tải…' : status === 'playing' ? 'Dừng' : status === 'error' ? 'Thử lại' : slow ? 'Nghe chậm' : 'Nghe';
  return (
    <button
      className="wl-sound"
      type="button"
      onClick={play}
      aria-label={label + ' ' + courses[lang][0]}
      title={label}
      aria-pressed={status === 'playing'}
    >
      <Volume2 size={17} />
      {slow || status === 'error' ? label : ''}
    </button>
  );
}
const routes: Record<string, string> = {
  '': '',
  tq: 'overview',
  bai: 'lessons',
  chu: 'alphabet',
  tu: 'wordbook',
  on: 'review',
  dict: 'dictionary',
  practice: 'skills',
  topics: 'topics',
  dialogue: 'dialogues',
  hoc: 'vocabulary',
  nghe: 'listening',
  noi: 'speaking',
  doc: 'reading',
  viet: 'writing',
  thi: 'quiz',
};
const skills = [
  ['hoc', 'Từ vựng', BookOpen],
  ['nghe', 'Nghe', Headphones],
  ['noi', 'Nói', Mic],
  ['doc', 'Đọc', BookOpen],
  ['viet', 'Viết', PenLine],
  ['thi', 'Kiểm tra', Headphones],
] as const;
const introductions = {
  ja: 'Từ lời chào đầu tiên đến cuộc phỏng vấn bằng tiếng Nhật. Mỗi bài có chữ Nhật, phiên âm Romaji và câu mẫu để bạn nghe rồi nói theo.',
  en: 'Thực hành tiếng Anh khi gọi món, hỏi đường và trao đổi công việc. Nghe câu mẫu ở hai tốc độ rồi ghi âm để so sánh cách phát âm.',
  ko: 'Làm quen với Hangul, cách chào hỏi và lời nói lịch sự. Mỗi bài có phiên âm và đoạn hội thoại để bạn luyện nói theo tình huống.',
};

function LanguageCatalog({ lang, user }: { lang: Lang; user: string }) {
  const [name, native, href, , , , summary] = courses[lang];
  const {data:greetings} = useGreetings();
  const preview = usePreview<{words:string[]; samples:Card[][]}>(lang);
  const progress = read(key(user, lang));
  const last = user === 'guest' ? undefined : progress.last;
  const [selected, setSelected] = useState(() => currentCourse(key(user, lang), lang, last));
  const levels = worldLevels[lang];
  const active = levels[selected];
  const { resume, next: catalogLesson } = coursePosition(key(user, lang), lang, selected, progress);
  const media = '/course-media/' + lang + '-';
  const tools = [
    ['Bảng chữ', 'alphabet', '1f524', 'Nghe và đọc từng âm'],
    ['Từ điển', 'dictionary', '1f4d5', 'Tra từ và cách đọc'],
    ['Hội thoại', 'dialogues', '1f4ac', 'Luyện nói theo tình huống'],
    ['Ôn tập', 'review', '1f4da', 'Ôn lại từ đã học'],
  ];
  return (
    <div className="study-home">
      <SiteHeader />
      <main className="language-catalog" style={style(lang)}>
        <section className="study-welcome">
          <div>
            <small>{native} · {summary}</small>
            <h1>Học {name.replace('Tiếng', 'tiếng')}<br /><em lang={lang}>{greetings?.[lang][0] ?? native}</em></h1>
            <p>{introductions[lang]}</p>
            <div>
              <Link className="study-btn" to={href + '/lessons/' + (catalogLesson + 1)}>
                {resume ? 'Tiếp tục học' : 'Bắt đầu bài ' + (catalogLesson + 1)} <ArrowRight size={18} />
              </Link>
              <Link className="study-outline" to="#levels">Chọn trình độ</Link>
            </div>
          </div>
          <img src={media + '0.webp'} alt="" width="768" height="512" />
        </section>
        <CatalogLinks />
        <section id="levels">
          <h2>Chọn trình độ <Link to={href + '?roadmap=1'}>Tất cả {lessons.length} bài <ArrowRight size={16} /></Link></h2>
          <div className="catalog-levels">
            {levels.map((level, index) => {
              const first = level.stages[0];
              const count = level.stages.length * 6;
              return (
                <article key={level.code}>
                  <img src={media + (index + 1) + '.webp'} loading="lazy" decoding="async" alt="" width="768" height="384" />
                  <div>
                    <h3>{levelLabel(lang, level)} <small>{count} bài</small></h3>
                    <b>{level.name} · Bài {first * 6 + 1}–{first * 6 + count}</b>
                    <p>{level.about}</p>
                    <footer>
                      <a href="#syllabus" onClick={() => setSelected(index)}>Xem nội dung</a>
                      <Link to={href + '?stage=' + (first + 1)}>Vào học <ArrowRight size={16} /></Link>
                    </footer>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        <SituationList lang={lang} />
        <section id="syllabus">
          <h2>Nội dung khóa học</h2>
          <div className="catalog-picker" role="group" aria-label="Trình độ">
            {levels.map((level, index) => (
              <button key={level.code} aria-pressed={selected === index} onClick={() => setSelected(index)}>
                {levelLabel(lang, level)}
              </button>
            ))}
          </div>
          <p className="catalog-note">Mỗi bài khoảng 10–15 phút, gồm 3 từ hoặc cụm từ, 3 mẫu câu và một đoạn hội thoại.
            {user === 'guest' && ' Đăng nhập để học và lưu tiến độ.'}</p>
          {active.stages.map((stage, index) => (
            <details className="catalog-stage" key={stage} open={index === 0}>
              <summary>
                <Pic id={stageIcons[stage]} size={30} />
                <span>Chặng {stage + 1} · {stages[stage]}</span>
                <small>Bài {stage * 6 + 1}–{stage * 6 + 6}</small>
                <ArrowRight size={17} />
              </summary>
              <div>
                {lessons.slice(stage * 6, stage * 6 + 6).map((lesson, i) => {
                  const id = stage * 6 + i;
                  return (
                    <Link key={id} to={href + '/lessons/' + (id + 1)}>
                      <Pic id={lessonIcons[id]} size={28} />
                      <span><b>{id + 1}. {lesson.title}</b><small lang={lang}>{preview.data?.words[id]}</small></span>
                      {progress.scores[id] === 6 ? <CheckCircle2 size={17} /> : <ArrowRight size={16} />}
                    </Link>
                  );
                })}
              </div>
            </details>
          ))}
        </section>
        <CatalogSections
          lang={lang}
          titles={lessons.map(lesson => lesson.title)}
          icons={lessonIcons}
          dialogues={[0, 6, 9].map((id, n) => ({
            id,
            lines: (preview.data?.samples[n] ?? []).map(card => {
              return { text: card[lang], reading: roman(card, lang), vi: card.vi };
            }),
          }))}
        />
        <section id="tools">
          <h2>Công cụ học tập</h2>
          <div className="study-tiles">
            {tools.map(([title, path, icon, text]) => (
              <Link key={path} to={href + '/' + path}>
                <Pic id={icon} size={34} />
                <div><strong>{title}</strong><span>{text}</span></div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <StudyFooter />
    </div>
  );
}
export function World({ lang, catalog = false, home = false }: { lang?: Lang; catalog?: boolean; home?: boolean }) {
  const user = useAuthStore((s) => s.user?.id || 'guest');
  const sync = useSyncStatus();
  const booting = useAuthStore((s) => s.isBootstrapping);
  useEffect(() => {
    const old = document.title;
    if (lang) document.title = 'Học ' + courses[lang][0].toLowerCase() + ' · HanLearn';
    return () => {
      document.title = old;
    };
  }, [lang]);
  if (booting) return <p role="status">Đang mở lộ trình…</p>;
  if (lang && catalog) return <LanguageCatalog key={lang} lang={lang} user={user} />;
  if (!lang && !home && user !== 'guest') return <Navigate replace to="/dashboard" />;
  return (
    <div className="world">
      <SiteHeader />
      {lang ? <Course key={key(user, lang)} lang={lang} storage={key(user, lang)} /> : <Home user={user} />}
      <StudyFooter status={sync} />
    </div>
  );
}
function Course({ lang, storage }: { lang: Lang; storage: string }) {
  const [params] = useSearchParams();
  const userId = useAuthStore(s => s.user?.id);
  useEffect(() => {
    if (userId) rememberLanguage(userId, lang);
  }, [userId, lang]);
  const go = useNavigate();
  const path = useLocation().pathname.split('/').filter(Boolean);
  const sync = useSyncStatus();
  const [state, set] = useState(() => {
    const saved = read(storage);
    const completed = new Set(saved.skills);
    // A perfect score in the previous six-question drill covers every card.
    lessons.forEach((unit, j) => {
      for (const [kind, mode] of [['listening', 'nghe'], ['reading', 'doc']]) {
        if (saved.drills?.[j + '-' + kind] === 100)
          unit.ids.forEach(id => completed.add(mode + '-' + id));
      }
    });
    return { ...saved, skills: [...completed] } as State;
  });
  const [error, warn] = useState(false);
  const page = Object.keys(routes).find((k) => routes[k] === path[1]) || params.get('m') || '';
  const i = Number(path[2] || params.get('b')) - 1;
  const entry = Number.isInteger(i) ? lessons[i] : undefined;
  const content = useStudy<WorldLesson>(lang, 'lesson/' + (i+1), !!entry);
  const lesson = entry ? content.data : undefined;
  const [name, native, href] = courses[lang];
  function change(update: Partial<State>) {
    const next = { ...state, ...update };
    set(next);
  }
  function save(id: number) {
    change({ saved: state.saved.includes(id) ? state.saved.filter((n) => n !== id) : [...state.saved, id] });
  }
  const saved = (card: Card) => (
    <button
      className="wl-save"
      aria-pressed={state.saved.includes(card.id)}
      aria-label={state.saved.includes(card.id) ? 'Bỏ lưu' : 'Lưu vào sổ từ'}
      onClick={() => save(card.id)}
    >
      <Bookmark size={18} fill={state.saved.includes(card.id) ? 'currentColor' : 'none'} />
    </button>
  );
  const picked = Number(params.get('stage')) - 1;
  const requested = Number(params.get('unit')) - 1;
  const specified = entry ? i : Number.isInteger(requested) && lessons[requested] ? requested : undefined;
  const level = specified !== undefined ? levelOfStage(lang, Math.floor(specified / 6))
    : stages[picked] ? levelOfStage(lang, picked) : currentCourse(storage, lang, state.last);
  const scope = courseList(lang)[level];
  const { start, end } = scope;
  const size = end - start;
  const position = coursePosition(storage, lang, level, state);
  const stage = stages[picked] && specified === undefined ? picked : Math.floor((specified ?? position.next) / 6);
  const next = Math.floor(position.next / 6) === stage ? position.next : stage * 6;
  const done = lessons.slice(start, end).filter((_, j) => state.scores[start + j] === 6).length;
  const within = (id: number) => lessonOf(id) >= start && lessonOf(id) < end;
  const vocabulary = usePreview<{words:string[]}>(lang, !entry && (!page || page==='hoc'));
  const previews = useStudy<{text:string; vi:string}[]>(lang,'stage/' + (stage+1),
    !entry && ['nghe','noi','doc','viet'].includes(page));
  const scopedSkills = (state.skills || []).filter(k => within(Number(k.split('-')[1])));
  const link = (j: number, mode = 'hoc', n = 0) =>
    href + '/' + (routes[mode] || 'vocabulary') + '/' + (j + 1) + (n ? '?card=' + n : '');
  const skill = skills.find(([id]) => id === page);
  const mode = skill?.[0] || 'hoc';
  const nextSkill = skills[skills.findIndex(([key]) => key === mode) + 1];
  function mark(type: string) {
    set((old) => ({ ...old, skills: Array.from(new Set([...(old.skills || []), type + '-' + card!.id])) }));
  }
  const pos = Number(params.get('card') || 0);
  const index = Number.isInteger(pos) && pos >= 0 && pos < 6 ? pos : 0;
  const card = lesson?.cards[index];
  const model = lesson?.cards[3 + (index < 3 ? index : index + 1) % 3];
  useEffect(() => {
    rememberCourse(storage, level, lesson ? [i, mode, index].join(':') : undefined);
    if (lesson) set((previous) => ({ ...previous, last: i, step: index, mode }));
  }, [i, index, lesson, mode, level, storage]);
  useEffect(() => {
    try {
      storeWorld(lang, storage, state);
    } catch {
      warn(true);
    }
  }, [state, storage, lang]);
  function jump(j: number, mode = page) {
    go(link(i, mode, j), { replace: mode === page });
  }
  const current = entry ? content : undefined;
  if (current?.isError) return <button onClick={() => void current.refetch()}>Tải lại bài học</button>;
  if (current && !current.data) return <p role="status">Đang tải bài học…</p>;
  return (
    <main className={lesson && page !== 'bai' ? "wl-course hl-school hl-session" : "wl-course"}>
      {lesson && page !== 'bai' ? (
        <div className="lesson-heading">
          <Link className="wl-back" to={href + '/' + routes[mode] + '?stage=' + (Math.floor(i / 6) + 1)}>
            <BookOpen size={16} /> {scope.label} · Danh sách bài
          </Link>
          <h1>Bài {i + 1} · {lesson.title}</h1>
          <Link className="wl-back" to={href + '/lessons/' + (i + 1)}>Chi tiết</Link>
          <button aria-pressed={mode === 'thi'} onClick={() => jump(index, 'thi')}>Kiểm tra</button>
          {sync && <span className="wl-sync" role="status">{sync}</span>}
        </div>
      ) : (
      <header>
        <div>
          <Link to="/">
            <ArrowLeft size={16} /> Đổi ngôn ngữ
          </Link>
          <h1>
            {name} <span lang={lang}>{native}</span>
          </h1>
          <label className="wl-course-select">
            Khóa học
            <select value={level} onChange={e => {
              const chosen = Number(e.target.value);
              const target = coursePosition(storage, lang, chosen, state).next;
              const path = skill ? '/' + routes[mode] : ['practice', 'topics', 'dialogue', 'on', 'tq'].includes(page) ? '/' + routes[page] : '';
              go(href + path + '?stage=' + (Math.floor(target / 6) + 1));
            }}>
              {courseList(lang).map((c, n) => <option key={c.label} value={n}>{c.label} · {c.end - c.start} bài</option>)}
            </select>
          </label>
        </div>
        <div className="wl-progress">
          <b>
            {done}/{size} bài hoàn thành
          </b>
          <progress value={done} max={size} />
          {sync && <span className="wl-sync" role="status">{sync}</span>}
        </div>
      </header>
      )}
      {error && <p role="alert">Không lưu được tiến độ. Hãy kiểm tra quyền lưu trữ của trình duyệt.</p>}
      {lesson && (page === 'bai' || card) && (
        <LessonPicker index={i} start={start} end={end} titles={lessons.map(l => l.title)}
          change={j => go(link(j, page === 'bai' ? 'bai' : mode))} />
      )}
      {lesson && page === 'bai' ? (
        <LessonGuide
          lesson={lesson}
          lang={lang}
          i={i}
          state={state}
          link={link}
          saved={saved}
          back={href}
          onDrill={(kind, pct) =>
            set((old) => {
              const id = i + '-' + kind;
              const best = Math.max(pct, old.drills?.[id] || 0);
              return best === old.drills?.[id] ? old : { ...old, drills: { ...old.drills, [id]: best } };
            })
          }
        />
      ) : lesson && card ? (
        <section className="lesson-work">
          <SkillTabs active={skills.findIndex(([m]) => m===mode)} total={lesson.cards.length}
            counts={skills.map(([m]) => m==='thi' ? state.scores[i] ?? 0 :
              lesson.cards.filter(c=>state.skills?.includes(m+'-'+c.id)).length)}
            onSelect={n => jump(index,skills[n][0])} />
          {page === 'thi' ? (
            <Quiz
              key={i}
              cards={lesson.cards}
              lang={lang}
              onFinish={(score) =>
                change({
                  scores: { ...state.scores, [i]: Math.max(score, state.scores[i] || 0) },
                  last: i,
                  step: 0,
                  mode: 'hoc',
                })
              }
              next={i < end - 1 ? href + '/lessons/' + (i + 2) : href + '?stage=' + (stage + 1)}
              nextLabel={i < end - 1 ? 'Bài tiếp theo' : 'Về lộ trình'}
            />
          ) : (
            <>
              <div className="hl-row hl-steps lesson-six" aria-label="Chọn thẻ">
                {lesson.cards.map((item, n) => (
                  <button key={item.id} aria-pressed={index === n} aria-current={index === n ? 'step' : undefined} onClick={() => jump(n)}>
                    {n + 1}{state.skills?.includes(mode + '-' + item.id) && <Check size={14} aria-label="Đã luyện" />}
                  </button>
                ))}
              </div>
              <div className={'hl-card hl-current lesson-focus wl-' + mode} key={card.id + page}>
                <div className="hl-model">
                {state.skills?.includes(mode + '-' + card.id) && <b>✓ Đã luyện</b>}
                <div className="wl-flex">
                  <small>
                    {index < 3 ? 'TỪ & CỤM TỪ' : 'MẪU CÂU'} · {index + 1}/6
                  </small>
                  {saved(card)}
                </div>
                {page === 'nghe' || page === 'doc' ? (
                  <Comprehension lang={lang} card={card} cards={lesson.cards} listening={page === 'nghe'} pass={() => mark(mode)} />
                ) : page === 'viet' ? (
                  <Writing card={card} lang={lang} pass={() => mark('viet')} />
                ) : (
                  <>
                    <div className="wl-topic-label"><Pic id={lessonIcons[i]} size={36} />{lesson.title}</div>
                    <h3 lang={lang}>{card[lang]}</h3>
                    {roman(card, lang) && <em>{roman(card, lang)}</em>}
                    <p>{card.vi}</p>
                    <div className="wl-controls">
                      <Listen lang={lang} text={card[lang]} label="Nghe mẫu" />
                      <Listen lang={lang} text={card[lang]} slow label="Chậm ×0,65" />
                    </div>
                    {page === 'noi' && <Speaking card={card} lang={lang} pass={() => mark('noi')} />}
                  </>
                )}
                </div>
                {mode === 'hoc' && model && (
                  <aside className="hl-examples">
                    <div className="hl-sample">
                      <small>CÂU MẪU CỦA BÀI</small>
                      <h2 lang={lang}>{model[lang]} <Listen compact lang={lang} text={model[lang]} /></h2>
                      <b>{roman(model,lang)}</b>
                      <p>{model.vi}</p>
                    </div>
                    <strong>Ghi nhớ</strong>
                    <p>{lesson.tip}</p>
                  </aside>
                )}
              </div>
              <div className="hl-row hl-next">
                  <button disabled={index === 0} onClick={() => jump(index - 1)}>
                    Quay lại
                  </button>
                  <button
                    className="hl-main"
                    onClick={() => {
                      if (mode === 'hoc') mark('hoc');
                      if (index < 5) jump(index + 1);
                      else jump(0, nextSkill[0]);
                    }}
                  >
                    {index < 5 ? (mode !== 'hoc' && !state.skills?.includes(mode + '-' + card.id) ? 'Bỏ qua' : 'Tiếp theo') : nextSkill[0] === 'thi' ? 'Kiểm tra' : 'Luyện ' + nextSkill[1].toLowerCase()}
                    <ArrowRight size={16} />
                  </button>
              </div>
              {mode !== 'hoc' && <aside><b>Ghi nhớ</b> {lesson.tip}</aside>}
              {mode === 'hoc' && <LessonExchange lang={lang} lines={lesson.exchange.lines}
                vi={lesson.exchange.vi} title={lesson.title} />}
            </>
          )}
        </section>
      ) : page === 'tq' ? (
        <Overview lang={lang} state={{ ...state, skills: scopedSkills, saved: state.saved.filter(within),
          scores: Object.fromEntries(Object.entries(state.scores).filter(([j]) => +j >= start && +j < end)),
          last: position.resume ? position.next : undefined, mode: position.mode, step: position.step }} next={next} link={link} />
      ) : page === 'dict' ? (
        <Lookup lang={lang} />
      ) : ['practice', 'topics', 'dialogue'].includes(page) ? (
        <ExploreWorld start={start} end={end} initial={next} key={page + level} lang={lang} page={page} onScore={(id, score) => {
          set(old => ({ ...old, drills: { ...old.drills, [id]: Math.max(score, old.drills?.[id] ?? 0) } }));
        }} />
      ) : page === 'chu' ? (
        <Alphabet lang={lang} />
      ) : page === 'tu' ? (
        <Lexicon lang={lang} saved={saved} ids={state.saved} />
      ) : page === 'on' ? (
        <Review key={level} lang={lang} state={state} ids={[...owner.keys()].filter(within)} />
      ) : (
        <>
          <div className="wl-modes">
            {skills.map(([k, title, I]) => (
              <Link key={k} to={href + '/' + routes[k] + '?stage=' + (stage + 1)} aria-current={page === k ? 'page' : undefined}>
                <I size={21} />
                <b>{title}</b>
                <span>
                  {k === 'thi'
                    ? done + '/' + size + ' bài'
                    : scopedSkills.filter((x) => x.startsWith(k + '-')).length + '/' + size * 6 + ' thẻ'}
                </span>
              </Link>
            ))}
          </div>
          {skill ? (
            <section className={'wl-section-title wl-' + mode}>
              <h2>
                {skill[1]} · {name}
              </h2>
              <p>
                {
                  {
                    hoc: 'Nghe phát âm, đọc từ và ghi nhớ ví dụ.',
                    nghe: 'Nghe ở hai tốc độ và chọn nghĩa tiếng Việt phù hợp.',
                    doc: 'Đọc từ hoặc câu và chọn nghĩa trước khi xem phiên âm.',
                    noi: 'Nghe mẫu, đọc thành tiếng và kiểm tra nội dung.',
                    viet: 'Đọc nghĩa tiếng Việt và viết lại bằng ngôn ngữ đang học.',
                    thi: 'Làm đúng 6 câu để hoàn thành bài.',
                  }[skill[0]]
                }
              </p>
            </section>
          ) : (
            <section className="wl-continue">
              <div>
                <small>
                  {done === size ? 'ÔN LẠI' : position.resume ? 'HỌC TIẾP' : 'BẮT ĐẦU'}
                </small>
                <h2>
                  Bài {next + 1} · {lessons[next].title}
                </h2>
                <p>3 từ và cụm từ · 3 mẫu câu · 6 câu kiểm tra</p>
                <Link
                  className="wl-primary"
                  to={next === position.next && position.mode ? link(next, position.mode, position.step) : href + '/lessons/' + (next + 1)}
                >
                  Vào bài học <ArrowRight size={17} />
                </Link>
              </div>
              <Art lang={lang} />
            </section>
          )}
          <section className="wl-stage">
            <div className="wl-levels" role="tablist" aria-label="Chọn trình độ">
              {worldLevels[lang].map((lv, n) => {
                const first = lv.stages[0] * 6,
                  last = lv.stages[lv.stages.length - 1] * 6 + 6;
                const passed = lessons.slice(first, last).filter((_, k) => state.scores[first + k] === 6).length;
                const target = Math.floor(coursePosition(storage, lang, n, state).next / 6);
                return (
                  <Link
                    key={lv.code}
                    role="tab"
                    replace
                    to={'?stage=' + (target + 1)}
                    aria-selected={n === level}
                    aria-current={n === level ? 'true' : undefined}
                  >
                    <b>{levelLabel(lang, lv)}</b>
                    <span>{lv.name}</span>
                    <small>
                      {passed}/{last - first} bài
                    </small>
                  </Link>
                );
              })}
            </div>
            <p className="wl-level-about">{worldLevels[lang][level].about}</p>
            <h2 id="wl-list">
              {levelLabel(lang, worldLevels[lang][level])} · Chặng {stage + 1} · {stages[stage]}
              <small>
                {lessons.slice(stage * 6, stage * 6 + 6).filter((_, k) => state.scores[stage * 6 + k] === 6).length}
                /6 bài hoàn thành
              </small>
            </h2>
            <div className="wl-stages" role="tablist" aria-label="Chọn chặng học">
              {stages.map((title, s) => {
                if (!worldLevels[lang][level].stages.includes(s)) return null;
                const finished = lessons.slice(s * 6, s * 6 + 6).every((_, k) => state.scores[s * 6 + k] === 6);
                return (
                  <Link
                    key={title}
                    role="tab"
                    replace
                    to={'?stage=' + (s + 1)}
                    aria-selected={s === stage}
                    aria-current={s === stage ? 'true' : undefined}
                    title={title}
                  >
                    <b>Chặng {s + 1}</b>
                    <span>{title}</span>
                    {finished && <CheckCircle2 size={15} aria-label="Đã hoàn thành" />}
                  </Link>
                );
              })}
            </div>
            <div className="wl-units">
              {lessons.slice(stage * 6, stage * 6 + 6).map((l, k) => {
                const j = stage * 6 + k;
                const marks = (m: string) => l.ids.filter(id => state.skills?.includes(m + '-' + id)).length;
                const activity = marks('hoc') + marks('nghe') + marks('noi') + marks('doc') + marks('viet') + (state.scores[j] || 0);
                const doneHere =
                  skill && mode !== 'thi'
                    ? l.ids.every(id => state.skills?.includes(mode + '-' + id))
                    : state.scores[j] === 6;
                return (
                  <Link
                    key={j}
                    className={doneHere ? 'is-done' : ''}
                    to={skill ? link(j, mode) : href + '/lessons/' + (j + 1)}
                  >
                    <Pic id={lessonIcons[j] || stageIcons[stage]} size={40} />
                    <small>
                      BÀI {j + 1} ·{' '}
                      {skill && mode !== 'thi'
                        ? marks(mode) + '/6 thẻ'
                        : skill
                          ? state.scores[j] === undefined
                            ? 'Chưa kiểm tra'
                            : 'Điểm ' + state.scores[j] + '/6'
                          : activity + '/36 hoạt động'}
                    </small>
                    <strong>{l.title}</strong>
                    <span lang={mode === 'viet' ? 'vi' : lang}>
                      {mode === 'hoc'
                        ? vocabulary.data?.words[j]
                        : mode === 'viet'
                          ? previews.data?.[k]?.vi
                          : mode === 'thi'
                            ? 'Nghe · Đọc · Chọn nghĩa'
                            : previews.data?.[k]?.text}
                    </span>
                    <progress
                      value={skill && mode !== 'thi' ? marks(mode) : skill ? state.scores[j] || 0 : activity}
                      max={skill ? 6 : 36}
                    />
                    {doneHere && <CheckCircle2 className="wl-done" size={20} aria-label="Đã hoàn thành" />}
                  </Link>
                );
              })}
            </div>
            <div className="wl-flex wl-pager">
              {stage * 6 > start ? (
                <Link replace to={'?stage=' + stage}>
                  <ArrowLeft size={16} /> Chặng {stage}
                </Link>
              ) : (
                <span />
              )}
              {(stage + 1) * 6 < end && (
                <Link replace to={'?stage=' + (stage + 2)}>
                  Chặng {stage + 2} <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

const stages = [
  'Bước đầu làm quen',
  'Giao tiếp hằng ngày',
  'Cuộc sống và công việc',
  'Sinh hoạt tại nhà',
  'Du lịch và công sở',
  'Thói quen và cuộc sống',
  'Dịch vụ và giải trí',
  'Sự nghiệp và tương lai',
  'Thương lượng và cộng đồng',
  'Phân tích và phản biện',
  'Hàm ý và sắc thái',
].slice(0, Math.ceil(lessons.length / 6));
const stageIcons = ['1f44b', '2615', '1f4bc', '1f3e0', '2708', '1f4c5', '1f3c3', '1f393', '1f91d', '1f50d', '1f3a8'];
/** One picture per lesson, in lesson order (like the HSK lesson cards). */
const lessonIcons = [
  '1f44b', '1f91d', '1f3e1', '1f9d1-200d-1f91d-200d-1f9d1', '1f522', '23f0',
  '2615', '1f35c', '1f6cd', '1f5fa', '1f68c', '1f3e8',
  '1f326', '1f3b5', '1f3eb', '1f4bc', '1f3e5', '1f4c5',
  '1f3e0', '1f9f9', '1f373', '1f6d2', '1f4e6', '1f4de',
  '2708', '1f686', '1f3ef', '1f50d', '1f4c8', '1f333',
  '1f305', '1f4c6', '1f341', '1f3a8', '1f9cd', '1f604',
  '1f3e6', '1f471', '1f3c3', '1f431', '1f38a', '1f381',
  '1f454', '2709', '1f4bb', '1f37d', '26a0', '1f31f',
  '23f0', '1f4bb', '1f4bc', '1f4e6', '1f68c', '1f5fa',
  '1f522', '1f4c8', '1f393', '1f3e6', '1f3eb', '1f50d',
  '1f91d', '1f604', '1f30a', '1f4da', '2709', '1f3a8',
];
const skillNames: Record<string, string> = { hoc: 'Từ vựng', nghe: 'Nghe', noi: 'Nói', doc: 'Đọc', viet: 'Viết' };
const scriptHint: Record<Lang, string> = {
  ja: 'Chữ Nhật đi kèm phiên âm Romaji. Hãy nhìn chữ, nghe mẫu rồi đọc theo phiên âm.',
  en: 'Nghe mẫu ở tốc độ 0,85×, sau đó bật “Nghe chậm” để bắt từng âm cuối.',
  ko: 'Chữ Hangul đi kèm phiên âm Latin. Hãy đọc theo từng khối âm tiết.',
};
type Line = [text: string, roman: string, vi: string];
/** Detailed lesson content: grammar points, a dialogue, a short reading and a culture note. */
type Detail = {
  g: [form: string, use: string, examples: Line[]][];
  d: Line[];
  r: [text: string, roman: string, vi: string, question: string, options: string[], answer: number];
  c: string;
};
type Guide = { extra: Card[]; dialog: Card[]; detail: Detail };
/** A spoken line for AudioButton, keyed so playback stops when the line changes. */
const spoken = (id: number, text: string) => ({ id, ja: text, en: text, ko: text });
function LineList({ lang, lines, base }: { lang: Lang; lines: Line[]; base: number }) {
  return (
    <ul className="wl-vocab wl-lines">
      {lines.map(([text, roman, vi], k) => (
        <li key={k}>
          <div>
            <strong lang={lang}>{text}</strong>
            {roman && <em>{roman}</em>}
            <p>{vi}</p>
          </div>
          <div className="wl-controls">
            <AudioButton lang={lang} card={spoken(base + k, text)} />
            <AudioButton lang={lang} card={spoken(base + k, text)} slow />
          </div>
        </li>
      ))}
    </ul>
  );
}
function Reading({ lang, i, reading }: { lang: Lang; i: number; reading: Detail['r'] }) {
  const [text, roman, vi, question, options, answer] = reading;
  const [show, setShow] = useState<'' | 'roman' | 'vi'>('');
  const [picked, pick] = useState<number>();
  // A fixed order per lesson, so the right answer is not always in the same place.
  const order = options.map((_, k) => (k + i) % options.length);
  if (i % 2) order.reverse();
  const correct = picked === answer;
  return (
    <div className="wl-reading">
      <div className="wl-reading-text">
        <p lang={lang}>{text}</p>
        <ReadPassage key={text} text={text} lang={lang} />
        <div className="wl-controls">
          <AudioButton lang={lang} card={spoken(-1 - i, text)} />
          <AudioButton lang={lang} card={spoken(-1 - i, text)} slow />
          {roman && (
            <button type="button" aria-pressed={show === 'roman'} onClick={() => setShow(show === 'roman' ? '' : 'roman')}>
              Phiên âm
            </button>
          )}
          <button type="button" aria-pressed={show === 'vi'} onClick={() => setShow(show === 'vi' ? '' : 'vi')}>
            Bản dịch
          </button>
        </div>
        {show === 'roman' && <p className="wl-reading-aid">{roman}</p>}
        {show === 'vi' && <p className="wl-reading-aid">{vi}</p>}
      </div>
      <p>
        <b>Câu hỏi:</b> {question}
      </p>
      <div className="wl-answers">
        {order.map((k) => (
          <button key={k} type="button" disabled={correct} className={picked !== k ? '' : correct ? 'good' : 'wrong'}
            onClick={() => pick(k)}>
            {options[k]}
          </button>
        ))}
      </div>
      <p role="status">{correct ? '✓ Chính xác!' : picked !== undefined ? 'Chưa đúng. Đọc lại đoạn văn rồi thử lại nhé.' : ''}</p>
    </div>
  );
}
function LessonGuide({
  lesson,
  lang,
  i,
  state,
  link,
  saved,
  back,
  onDrill,
}: {
  lesson: WorldLesson;
  lang: Lang;
  i: number;
  state: State;
  link: (j: number, mode?: string, n?: number) => string;
  saved: (c: Card) => React.ReactNode;
  back: string;
  onDrill: (kind: DrillKind, pct: number) => void;
}) {
  const guide = useStudy<Guide>(lang, 'guide/' + (i+1));
  if (guide.isError) return <button onClick={() => void guide.refetch()}>Tải lại nội dung chi tiết</button>;
  if (!guide.data) return <p role="status">Đang tải nội dung chi tiết…</p>;
  const { detail, dialog, extra } = guide.data;
  const scope = courseList(lang)[levelOfStage(lang, Math.floor(i / 6))];
  const words = lesson.cards.slice(0, 3);
  const sentences = lesson.cards.slice(3);
  let section = 0;
  const heading = (title: string) => <h3>{++section}. {title}</h3>;
  const practised = state.skills || [];
  const steps = [
    ['hoc', 'Học từ', 'Nghe, đọc và ghi nhớ 6 thẻ của bài.', BookOpen],
    ['nghe', 'Luyện nghe', 'Nghe từng câu và chọn nghĩa phù hợp.', Headphones],
    ['noi', 'Luyện nói', 'Nghe câu mẫu, ghi âm giọng của bạn và so sánh.', Mic],
    ['doc', 'Luyện đọc', 'Đọc từ và câu rồi chọn nghĩa tiếng Việt.', BookOpen],
    ['viet', 'Luyện viết', 'Nhìn nghĩa tiếng Việt và viết lại bằng ' + courses[lang][0].toLowerCase() + '.', PenLine],
    ['thi', 'Kiểm tra', 'Trả lời đúng 6/6 câu để hoàn thành bài.', Headphones],
  ] as const;
  const row = (c: Card) => (
    <li key={c.id}>
      <div>
        <strong lang={lang}>{c[lang]}</strong>
        {roman(c, lang) && <em>{roman(c, lang)}</em>}
        <p>{c.vi}</p>
      </div>
      <div className="wl-controls">
        <AudioButton lang={lang} card={c} />
        <AudioButton lang={lang} card={c} slow />
        {saved(c)}
      </div>
    </li>
  );
  return (
    <article className="wl-guide">
      <Link className="wl-back" to={back + '?stage=' + (Math.floor(i / 6) + 1)}>
        <ArrowLeft size={16} /> Tất cả bài học
      </Link>
      <header>
        <span className="wl-topic-art"><Pic id={lessonIcons[i]} size={64} /></span>
        <small>
          Bài {i + 1}/{lessons.length} · {levelLabel(lang, worldLevels[lang][levelOfStage(lang, Math.floor(i / 6))])} ·{' '}
          {stages[Math.floor(i / 6)]}
        </small>
        <h2>{lesson.title}</h2>
        <p>
          Sau bài này bạn sẽ hiểu và dùng được <b>9 từ, cụm từ</b>, <b>3 mẫu câu</b> và <b>2 điểm ngữ pháp</b> về
          chủ đề “{lesson.title.toLowerCase()}”, nghe hiểu một đoạn hội thoại, đọc hiểu một đoạn văn ngắn và biết
          thêm về văn hóa giao tiếp. Thời gian học khoảng 20–30 phút.
        </p>
        <div className="wl-controls">
          <Link className="wl-primary" to={link(i, 'hoc')}>
            Bắt đầu học <ArrowRight size={16} />
          </Link>
          <Link to={link(i, 'thi')}>Làm kiểm tra ngay</Link>
          {state.scores[i] !== undefined && <b>Điểm tốt nhất {state.scores[i]}/6</b>}
        </div>
      </header>
      <section>
        {heading('Từ và cụm từ')}
        <p className="wl-hint">{scriptHint[lang]}</p>
        <ul className="wl-vocab">{words.map(row)}</ul>
      </section>
      <section>
        {heading('Từ vựng mở rộng')}
        <p className="wl-hint">6 từ bổ sung cùng chủ đề để bạn nói được nhiều hơn.</p>
        <ul className="wl-vocab wl-vocab-grid">{extra.map(row)}</ul>
      </section>
      <section>
        {heading('Mẫu câu')}
        <ul className="wl-vocab">{sentences.map(row)}</ul>
        <LessonExchange lang={lang} lines={lesson.exchange.lines} vi={lesson.exchange.vi} title={lesson.title} />
      </section>
      <section>
        {heading('Ngữ pháp trọng tâm')}
        <aside>
          <b>Ghi nhớ</b> {lesson.tip}
        </aside>
        {detail?.g.map(([form, use, examples], k) => (
          <article key={form} className="wl-grammar">
            <h4 lang={lang}>{form}</h4>
            <p>{use}</p>
            <LineList lang={lang} lines={examples} base={i * 1000 + k * 10} />
          </article>
        ))}
      </section>
      {detail ? (
        <section>
          {heading('Hội thoại')}
          <p className="wl-hint">Nghe cả đoạn rồi đọc to từng vai A và B.</p>
          <div className="wl-chat">
            {detail.d.map(([text, roman, vi], k) => (
              <article key={k}>
                <b>{k % 2 ? 'B' : 'A'}</b> <AudioButton lang={lang} card={spoken(i * 1000 + 100 + k, text)} />
                <h3 lang={lang}>{text}</h3>
                {roman && <em>{roman}</em>}
                <p>{vi}</p>
              </article>
            ))}
          </div>
        </section>
      ) : dialog.length === 2 && (
        <section>
          {heading('Hội thoại mẫu')}
          <div className="wl-chat">
            {dialog.map((c, k) => (
              <article key={c.id}>
                <b>{k ? 'B' : 'A'}</b> <AudioButton lang={lang} card={c} />
                <h3 lang={lang}>{c[lang]}</h3>
                {roman(c, lang) && <em>{roman(c, lang)}</em>}
                <p>{c.vi}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      {detail && (
        <section>
          {heading('Đọc hiểu')}
          <p className="wl-hint">Đọc đoạn văn, bật phiên âm hoặc bản dịch khi cần, rồi trả lời câu hỏi.</p>
          <Reading key={i} lang={lang} i={i} reading={detail.r} />
        </section>
      )}
      {detail && (
        <section>
          {heading('Văn hóa và mẹo giao tiếp')}
          <aside className="wl-culture">{detail.c}</aside>
        </section>
      )}
      <section id="exercises">
        {heading('Bài tập')}
        <p className="wl-hint">Làm bài tập ngay trên trang để ghi nhớ từ và mẫu câu của bài.</p>
        <Drills key={i} lang={lang} lesson={lesson} extra={extra} dialog={dialog} i={i} best={state.drills || {}} onDrill={onDrill} />
      </section>
      <section>
        {heading('Các bước luyện tập')}
        <ol className="wl-steps">
          {steps.map(([m, t, d, I], k) => {
            const ok = m === 'thi'
                ? state.scores[i] === 6
                : lesson.cards.every((c) => practised.includes(m + '-' + c.id));
            return (
              <li key={m}>
                <Link to={link(i, m)}>
                  <I size={20} />
                  <div>
                    <b>
                      Bước {k + 1} · {t}
                    </b>
                    <p>{d}</p>
                  </div>
                  {ok ? <CheckCircle2 size={20} /> : <ArrowRight size={17} />}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
      <nav className="wl-flex wl-pager">
        {i > scope.start ? (
          <Link to={back + '/lessons/' + i}>
            <ArrowLeft size={16} /> Bài {i}: {lessons[i - 1].title}
          </Link>
        ) : (
          <span />
        )}
        {i < scope.end - 1 && (
          <Link to={back + '/lessons/' + (i + 2)}>
            Bài {i + 2}: {lessons[i + 1].title} <ArrowRight size={16} />
          </Link>
        )}
      </nav>
    </article>
  );
}
function Overview({
  lang,
  state,
  next,
  link,
}: {
  lang: Lang;
  state: State;
  next: number;
  link: (j: number, mode?: string, n?: number) => string;
}) {
  const userName = useAuthStore((s) => s.user?.name);
  const [name, , href] = courses[lang];
  const { start, end } = courseList(lang)[levelOfStage(lang, Math.floor(next / 6))];
  const size = end - start;
  const scores = Object.entries(state.scores).map(([j, n]) => [Number(j), n] as const);
  const done = scores.filter(([, n]) => n === 6).length;
  const practised = state.skills || [];
  const learned = new Set(practised.map((x) => x.split('-')[1])).size;
  const avg = scores.length ? scores.reduce((s, [, n]) => s + n, 0) / scores.length : 0;
  const pct = Math.round((done * 100) / size);
  const resume = state.last !== undefined && lessons[state.last] && state.scores[state.last] !== 6;
  const target = resume ? link(next, state.mode || 'hoc', state.step) : link(next);
  const metrics = [
    ['Bài hoàn thành', done + '/' + size, pct + '% lộ trình', '1f3af', href + '?roadmap=1'],
    ['Thẻ đã luyện', String(learned), 'trên ' + size * 6 + ' thẻ học', '1f4da', href + '/vocabulary'],
    ['Từ đã lưu', String(state.saved.length), 'Xem sổ từ', '1f4dd', href + '/wordbook'],
    [
      'Điểm kiểm tra',
      scores.length ? avg.toFixed(1) + '/6' : '—',
      scores.length + ' bài đã làm',
      '1f31f',
      href + '/quiz',
    ],
  ];
  const recent = [...scores].sort((a, b) => b[0] - a[0]).slice(0, 5);
  return (
    <div className="hn-board wl-board">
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
          <h2>Chào {userName || 'bạn'}!</h2>
        </div>
        <Link to={href + '/review'}>
          <RotateCcw size={17} /> Ôn tập
        </Link>
      </div>
      <div className="hn-split">
        <section className="hn-hero">
          <div>
            <small>{done === size ? 'ÔN LẠI' : resume ? 'HỌC TIẾP' : 'BẮT ĐẦU HỌC'}</small>
            <h2>
              Bài {next + 1} · {lessons[next].title}
            </h2>
            <p>
              {name} · {levelLabel(lang, worldLevels[lang][levelOfStage(lang, Math.floor(next / 6))])} ·{' '}
              {stages[Math.floor(next / 6)]}
            </p>
            <Link className="hn-cta" to={target}>
              {resume ? 'Tiếp tục học' : 'Vào bài học'} <ArrowRight size={17} />
            </Link>
          </div>
          <Art lang={lang} />
        </section>
        <section className="hn-panel hn-goal">
          <small>
            <Target size={14} /> TIẾN ĐỘ KHÓA HỌC
          </small>
          <h2>
            {done} / {size} bài
          </h2>
          <ProgressBar value={pct} color="var(--accent)" />
          <p>
            {done === size
              ? 'Bạn đã hoàn thành toàn bộ khóa học!'
              : 'Còn ' + (size - done) + ' bài để hoàn thành khóa học.'}
          </p>
          <Link to={href + '/review'}>
            <Flame size={16} /> Ôn tập · {state.saved.length} từ đã lưu <ArrowRight size={16} />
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
              <Link to={href + '/skills'}>
                Kỹ năng <ArrowRight size={16} />
              </Link>
            </h2>
            <div className="hn-shortcuts">
              {(
                [
                  ['Nghe', 'listening', '1f3a7'],
                  ['Nói', 'speaking', '1f399'],
                  ['Viết', 'writing', '270d'],
                  ['Đọc', 'reading', '1f4d6'],
                  ['Bảng chữ', 'alphabet', '1f524'],
                  ['Từ điển', 'dictionary', '1f4d6'],
                ] as const
              ).map(([t, url, pic]) => (
                <Link key={url} to={href + '/' + url}>
                  <Pic id={pic} size={36} />
                  {t}
                </Link>
              ))}
            </div>
          </section>
          <section className="hn-panel">
            <h2>
              Lộ trình theo trình độ{' '}
              <Link to={href + '?roadmap=1'}>
                Tất cả bài <ArrowRight size={16} />
              </Link>
            </h2>
            {stages.map((title, s) => {
              if (s * 6 < start || s * 6 >= end) return null;
              const n = lessons.slice(s * 6, s * 6 + 6).filter((_, k) => state.scores[s * 6 + k] === 6).length;
              return (
                <Link key={title} className="hn-line" to={href + '?stage=' + (s + 1)}>
                  <Pic id={stageIcons[s]} />
                  <div>
                    <strong>
                      Chặng {s + 1} · {title}
                    </strong>
                    <p>
                      {levelLabel(lang, worldLevels[lang][levelOfStage(lang, s)])} · Bài {s * 6 + 1}–{s * 6 + 6}
                    </p>
                  </div>
                  <b>{n}/6</b>
                </Link>
              );
            })}
          </section>
        </div>
        <div className="hn-stack">
          <section className="hn-panel">
            <h2>Hoạt động {name.toLowerCase()}</h2>
            <p>Số thẻ đã luyện và số bài đạt điểm tối đa</p>
            {Object.entries(skillNames).map(([k, t]) => (
              <Link key={k} className="hn-line" to={href + '/' + routes[k]}>
                <Pic id={{ hoc: '1f4da', nghe: '1f3a7', noi: '1f399', doc: '1f4d6', viet: '270d' }[k]} size={23} />
                {t}
                <b>
                  {practised.filter((x) => x.startsWith(k + '-')).length}/{size * 6}
                </b>
              </Link>
            ))}
            <Link className="hn-line" to={href + '/quiz'}>
              <Pic id="1f3a7" size={23} />
              Kiểm tra
              <b>
                {done}/{size}
              </b>
            </Link>
            <Link className="hn-line" to={href + '/lessons/' + (next + 1) + '#exercises'}>
              <Pic id="1f3af" size={23} />
              Bài tập đã làm đủ 3 dạng
              <b>
                {
                  lessons.filter((_, j) => j >= start && j < end &&
                    drillKinds(lang).every((k) => state.drills?.[j + '-' + k] !== undefined),
                  ).length
                }
                /{size}
              </b>
            </Link>
          </section>
          <section className="hn-panel">
            <h2>Bài gần đây</h2>
            {recent.length ? (
              recent.map(([j, n]) => (
                <Link key={j} className="hn-line" to={link(j, 'thi')}>
                  <Pic id={n === 6 ? '1f3c6' : '1f4d6'} />
                  <div>
                    <strong>
                      Bài {j + 1} · {lessons[j].title}
                    </strong>
                    <p>{n === 6 ? 'Đã hoàn thành' : 'Làm lại để đạt 6/6'}</p>
                  </div>
                  <b>{n}/6</b>
                </Link>
              ))
            ) : (
              <p>Làm bài kiểm tra đầu tiên để xem kết quả tại đây.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
function Comprehension({ lang, card, cards, listening, pass }: {
  lang: Lang; card: Card; cards: Card[]; listening: boolean; pass: () => void;
}) {
  const [choices] = useState(() => shuffle([card, ...shuffle(cards.filter(c => c.id !== card.id)).slice(0, 3)]));
  const [answer, choose] = useState<number>();
  const correct = answer === card.id;
  return (
    <>
      <p>{listening ? 'Nghe và chọn nghĩa tiếng Việt.' : 'Đọc và chọn nghĩa tiếng Việt.'}</p>
      {(!listening || correct) && <h3 lang={lang}>{card[lang]}</h3>}
      {!listening && <ReadCheck text={card[lang]} lang={lang} />}
      {correct && roman(card, lang) && <em>{roman(card, lang)}</em>}
      {(listening || correct) && (
        <div className="wl-controls">
          <AudioButton lang={lang} card={card} />
          <AudioButton lang={lang} card={card} slow />
        </div>
      )}
      <div className="wl-answers">
        {choices.map(c => (
          <button key={c.id} disabled={correct} className={answer !== c.id ? '' : correct ? 'good' : 'wrong'}
            onClick={() => {
              choose(c.id);
              if (c.id === card.id) pass();
            }}>
            {c.vi}
          </button>
        ))}
      </div>
      <p role="status">{correct ? '✓ Chính xác! ' + card.vi : answer !== undefined ? 'Chưa đúng. Hãy thử lại.' : ''}</p>
    </>
  );
}

function Speaking({ card, lang, pass }: { card: Card; lang: Lang; pass: () => void }) {
  const [done, set] = useState(false);
  return (
    <div className="wl-record">
      {done ? (
        <b>✓ Đọc đúng nội dung câu mẫu.</b>
      ) : (
        <RecordVoice text={card[lang]} lang={lang}
          done={() => {
            set(true);
            pass();
          }}
        />
      )}
    </div>
  );
}

function Writing({ card, lang, pass }: { card: Card; lang: Lang; pass: () => void }) {
  const [value, write] = useState('');
  const [status, set] = useState('');
  const ok = matchesAnswer(value, card[lang], lang);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        set(ok ? 'ok' : 'retry');
        if (ok) pass();
      }}
    >
      <p>Viết bằng {courses[lang][0].toLowerCase()}</p>
      <h3>{card.vi}</h3>
      <input
        value={value}
        lang={lang}
        autoComplete="off"
        aria-label="Câu trả lời"
        placeholder="Nhập câu trả lời…"
        onChange={(e) => {
          write(e.target.value);
          set('');
        }}
      />
      <div className="wl-controls">
        <AudioButton lang={lang} card={card} />
        <button disabled={!clean(value)} type="submit">
          Kiểm tra đáp án
        </button>
      </div>
      <p role="status">
        {status === 'ok' ? 'Chính xác!' : status === 'retry' ? 'Chưa khớp với câu mẫu. Hãy thử lại.' : ''}
      </p>
      <details>
        <summary>Xem câu mẫu</summary>
        <b lang={lang}>{card[lang]}</b> {roman(card, lang)}
      </details>
    </form>
  );
}
const drillTabs = {
  quiz: 'Trắc nghiệm',
  match: 'Nối từ',
  order: 'Sắp xếp câu',
  read: 'Đọc phiên âm',
} as const;
type DrillKind = keyof typeof drillTabs;
const drillKinds = (lang: Lang): DrillKind[] => ['quiz', 'match', lang === 'ja' ? 'read' : 'order'];
function Drills({
  lesson, extra, dialog,
  lang,
  i,
  best,
  onDrill,
}: {
  lang: Lang;
  i: number;
  lesson: WorldLesson; extra: Card[]; dialog: Card[];
  best: Record<string, number>;
  onDrill: (kind: DrillKind, pct: number) => void;
}) {
  const words = [...lesson.cards.slice(0, 3), ...extra];
  const kinds = drillKinds(lang);
  const [kind, pickKind] = useState<DrillKind>('quiz');
  const [round, again] = useState(0);
  const retry = () => again(round + 1);
  const done = (pct: number) => onDrill(kind, Math.round(Math.min(100, Math.max(0, pct))));
  return (
    <div className="wl-drills">
      <div className="wl-controls wl-switch" role="tablist">
        {kinds.map((k) => (
          <button key={k} role="tab" aria-pressed={kind === k} onClick={() => pickKind(k)}>
            {drillTabs[k]}
            {best[i + '-' + k] !== undefined && <b className="wl-best"> · {best[i + '-' + k]}%</b>}
          </button>
        ))}
      </div>
      {kind === 'quiz' ? (
        <Quiz key={'q' + round} cards={words} lang={lang} onFinish={(n) => done((n * 100) / words.length)} />
      ) : kind === 'match' ? (
        <Match key={'m' + round} lang={lang} cards={words} again={retry} done={done} />
      ) : kind === 'read' ? (
        <ReadRoman key={'r' + round} lang={lang} cards={words} again={retry} done={done} />
      ) : (
        <Order key={'o' + round} lang={lang} pool={[...lesson.cards.slice(3), ...dialog]} again={retry} done={done} />
      )}
    </div>
  );
}
type DrillProps = { lang: Lang; again: () => void; done: (pct: number) => void };
function Match({ lang, cards, again, done: report }: DrillProps & { cards: Card[] }) {
  const [set] = useState(() => shuffle(cards).slice(0, 5));
  const [left] = useState(() => shuffle(set));
  const [right] = useState(() => shuffle(set));
  const [picked, pick] = useState<number>();
  const [done, finish] = useState<number[]>([]);
  const [wrong, flag] = useState<number>();
  const [errors, count] = useState(0);
  function choose(id: number) {
    if (picked === undefined) return;
    if (id === picked) {
      finish([...done, id]);
      if (done.length + 1 === set.length) report((set.length * 100) / (set.length + errors));
      pick(undefined);
      flag(undefined);
    } else {
      flag(id);
      count(errors + 1);
    }
  }
  const complete = done.length === set.length;
  return (
    <div className="wl-study wl-match">
      <small>NỐI TỪ VỚI NGHĨA · Chọn một từ bên trái, rồi chọn nghĩa bên phải</small>
      <div className="wl-match-grid">
        <div>
          {left.map((c) => (
            <button
              key={c.id}
              lang={lang}
              disabled={done.includes(c.id)}
              aria-pressed={picked === c.id}
              className={done.includes(c.id) ? 'good' : ''}
              onClick={() => {
                pick(c.id);
                flag(undefined);
              }}
            >
              {c[lang]}
              {roman(c, lang) && <em>{roman(c, lang)}</em>}
            </button>
          ))}
        </div>
        <div>
          {right.map((c) => (
            <button
              key={c.id}
              disabled={done.includes(c.id) || picked === undefined}
              className={done.includes(c.id) ? 'good' : wrong === c.id ? 'wrong' : ''}
              onClick={() => choose(c.id)}
            >
              {c.vi}
            </button>
          ))}
        </div>
      </div>
      {complete && (
        <div role="status">
          <h3>
            <CheckCircle2 size={22} /> Hoàn thành! {errors ? errors + ' lần chọn sai' : 'Không sai lần nào'}
          </h3>
          <button className="wl-primary" onClick={again}>
            <RotateCcw size={16} /> Làm lượt khác
          </button>
        </div>
      )}
    </div>
  );
}
function ReadRoman({ lang, cards, again, done }: DrillProps & { cards: Card[] }) {
  const [questions] = useState(() =>
    shuffle(cards).map((card) => ({
      card,
      options: shuffle([card, ...shuffle(cards.filter((c) => c.id !== card.id)).slice(0, 3)]),
    })),
  );
  const [pos, go] = useState(0);
  const [answer, pick] = useState<number>();
  const [score, add] = useState(0);
  const q = questions[pos];
  if (!q)
    return (
      <div className="wl-study" role="status">
        <h3>
          {score}/{questions.length} câu đúng
        </h3>
        <button className="wl-primary" onClick={again}>
          <RotateCcw size={16} /> Làm lại
        </button>
      </div>
    );
  return (
    <div className="wl-study" key={pos}>
      <small>
        CÂU {pos + 1}/{questions.length} · CHỌN CÁCH ĐỌC ĐÚNG
      </small>
      <h3 lang={lang}>{q.card[lang]}</h3>
      <div className="wl-answers">
        {q.options.map((c) => (
          <button
            key={c.id}
            disabled={answer !== undefined}
            className={answer === undefined ? '' : c.id === q.card.id ? 'good' : answer === c.id ? 'wrong' : ''}
            onClick={() => {
              pick(c.id);
              if (c.id === q.card.id) add(score + 1);
            }}
          >
            {roman(c, lang)}
          </button>
        ))}
      </div>
      {answer !== undefined && (
        <>
          <p role="status">
            <b>{answer === q.card.id ? 'Chính xác!' : 'Đáp án đúng'}</b> · {roman(q.card, lang)} — {q.card.vi}
          </p>
          <div className="wl-controls">
            <AudioButton lang={lang} card={q.card} />
            <button
              className="wl-primary"
              onClick={() => {
                if (pos === questions.length - 1) done((score * 100) / questions.length);
                pick(undefined);
                go(pos + 1);
              }}
            >
              {pos === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'} <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function Order({ lang, pool, again, done }: DrillProps & { pool: Card[] }) {
  const [items] = useState(() => {
    const unique = pool.filter((c, k) => c && pool.findIndex((x) => x?.id === c.id) === k);
    return unique
      .map((card) => {
        const parts = card[lang].split(' ').filter(Boolean);
        let mixed = shuffle(parts.map((t, k) => ({ t, k })));
        if (parts.length > 1 && mixed.every((p, k) => p.k === k)) mixed = [...mixed.slice(1), mixed[0]];
        return { card, parts, mixed };
      })
      .filter((x) => x.parts.length >= 3);
  });
  const [pos, go] = useState(0);
  const [chosen, choose] = useState<number[]>([]);
  const [checked, check] = useState(false);
  const [score, add] = useState(0);
  const item = items[pos];
  if (!items.length) return <p>Bài này chưa có câu đủ dài để sắp xếp.</p>;
  if (!item)
    return (
      <div className="wl-study" role="status">
        <h3>
          {score}/{items.length} câu đúng
        </h3>
        <button className="wl-primary" onClick={again}>
          <RotateCcw size={16} /> Làm lại
        </button>
      </div>
    );
  const built = chosen.map((k) => item.mixed[k].t).join(' ');
  const right = built === item.parts.join(' ');
  return (
    <div className="wl-study wl-order" key={pos}>
      <small>
        CÂU {pos + 1}/{items.length} · SẮP XẾP THÀNH CÂU ĐÚNG
      </small>
      <h3 lang="vi">{item.card.vi}</h3>
      <div className="wl-order-line" aria-label="Câu của bạn">
        {chosen.length ? (
          chosen.map((k) => (
            <button
              key={k}
              lang={lang}
              disabled={checked}
              onClick={() => choose(chosen.filter((x) => x !== k))}
            >
              {item.mixed[k].t}
            </button>
          ))
        ) : (
          <span>Chạm vào các từ bên dưới theo đúng thứ tự</span>
        )}
      </div>
      <div className="wl-order-bank">
        {item.mixed.map((p, k) => (
          <button key={k} lang={lang} disabled={checked || chosen.includes(k)} onClick={() => choose([...chosen, k])}>
            {p.t}
          </button>
        ))}
      </div>
      {checked ? (
        <>
          <p role="status" className={right ? 'good' : 'wrong'}>
            <b>{right ? 'Chính xác!' : 'Chưa đúng. Đáp án:'}</b> <span lang={lang}>{item.card[lang]}</span>
            {roman(item.card, lang) && <em> · {roman(item.card, lang)}</em>}
          </p>
          <div className="wl-controls">
            <AudioButton lang={lang} card={item.card} />
            <button
              className="wl-primary"
              onClick={() => {
                if (pos === items.length - 1) done((score * 100) / items.length);
                choose([]);
                check(false);
                go(pos + 1);
              }}
            >
              {pos === items.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'} <ArrowRight size={16} />
            </button>
          </div>
        </>
      ) : (
        <div className="wl-controls">
          <button onClick={() => choose([])} disabled={!chosen.length}>
            Xóa
          </button>
          <button
            className="wl-primary"
            disabled={chosen.length !== item.parts.length}
            onClick={() => {
              check(true);
              if (right) add(score + 1);
            }}
          >
            Kiểm tra <Check size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
function shuffle<T>(entries: T[]) {
  const a = entries.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function Quiz({
  alternatives,
  exercise,
  cards,
  lang,
  onFinish,
  next,
  nextLabel,
}: {
  cards: Card[];
  lang: Lang;
  alternatives?: Card[];
  exercise?: 'listen' | 'read';
  onFinish?: (score: number) => void;
  next?: string;
  nextLabel?: string;
}) {
  const generate = () =>
    shuffle(cards).map((card) => ({
      card,
      answers: shuffle([
        card,
        ...shuffle(
          cards.length < 4
            ? (alternatives ?? cards).filter((c) => c.id !== card.id && c.vi !== card.vi && c[lang] !== card[lang])
            : cards.filter((c) => c.id !== card.id),
        ).slice(0, 3),
      ]),
    }));
  const [questions, renew] = useState(generate);
  const [pos, set] = useState(0);
  const [answer, pick] = useState<number>();
  const [mistakes, miss] = useState<Card[]>([]);
  const score = questions.length - mistakes.length;
  const question = questions[pos];
  if (!question)
    return (
      <div className="wl-study">
        <CheckCircle2 size={40} style={{ margin: 'auto' }} />
        <h3>
          {score}/{questions.length} câu đúng
        </h3>
        <p>
          {mistakes.length
            ? 'Nghe và ôn lại những câu bạn vừa bỏ lỡ.'
            : onFinish && !exercise
              ? 'Bạn đã hoàn thành bài học!'
              : 'Bạn đã trả lời đúng tất cả!'}
        </p>
        {mistakes.map((card) => (
          <div className="wl-flex" key={card.id}>
            <b lang={lang}>{card[lang]}</b>
            <span>{card.vi}</span>
            <AudioButton lang={lang} card={card} />
          </div>
        ))}
        <div className="wl-controls">
          <button
            onClick={() => {
              renew(generate());
              miss([]);
              set(0);
              pick(undefined);
            }}
          >
            <RotateCcw size={16} />
            Làm lại
          </button>
          {next && (
            <Link to={next} className="wl-primary">
              {nextLabel}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>
    );
  const { card, answers } = question;
  const audio = exercise ? exercise === 'listen' : pos % 3 === 0;
  const reverse = !exercise && pos % 3 === 2;
  return (
    <div className="wl-study" key={pos}>
      <small>
        CÂU {pos + 1}/{questions.length} ·{' '}
        {audio ? 'NGHE VÀ CHỌN NGHĨA' : reverse ? 'CHỌN CÁCH NÓI' : 'CHỌN NGHĨA ĐÚNG'}
      </small>
      {audio ? (
        <div className="wl-controls">
          <AudioButton card={card} lang={lang} />
          <AudioButton card={card} lang={lang} slow />
        </div>
      ) : (
        <h3 lang={reverse ? 'vi' : lang}>{reverse ? card.vi : card[lang]}</h3>
      )}
      <div className="wl-answers">
        {answers.map((c) => (
          <button
            key={c.id}
            disabled={answer !== undefined}
            className={answer === undefined ? '' : card.id === c.id ? 'good' : answer === c.id ? 'wrong' : ''}
            onClick={() => {
              pick(c.id);
              if (c.id !== card.id) miss([...mistakes, card]);
            }}
          >
            {reverse ? c[lang] : c.vi}
            {answer !== undefined && card.id === c.id && <Check size={18} />}
          </button>
        ))}
      </div>
      {answer !== undefined && (
        <>
          <p role="status">
            <b>{answer === card.id ? 'Chính xác!' : 'Đáp án đúng'}</b> · {card[lang]} — {card.vi}
          </p>
          <button
            className="wl-primary"
            onClick={() => {
              if (pos === questions.length - 1) onFinish?.(score);
              pick(undefined);
              set(pos + 1);
            }}
          >
            {pos === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}
            <ArrowRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}
function Review({ lang, state, ids }: { lang: Lang; state: State; ids: number[] }) {
  const [type, choose] = useState('all');
  const [seed, refresh] = useState(0);
  const [sample, set] = useState(() => shuffle(ids).slice(0, 12));
  // For very small saved sets fetch a few distractors, never the whole course.
  const requested = sample.length >= 4 ? sample : [...sample, ...ids.filter(id => !sample.includes(id)).slice(0,6)];
  const query = useStudy<Results<Card>>(lang, 'terms', true, { ids: requested.join(',') });
  const cards = query.data?.items.map(row => row.body);
  return (
    <section>
      <h2>Ôn tập nhanh</h2>
      <div className="wl-controls">
        {['all', 'saved', 'studied'].map((k, i) => {
          const pool =
            k === 'saved'
              ? ids.filter(id => state.saved.includes(id))
              : k === 'studied'
                ? ids.filter(id => state.scores[lessonOf(id)] !== undefined)
                : ids;
          return (
            <button
              key={k}
              aria-pressed={type === k}
              disabled={!pool.length}
              onClick={() => {
                choose(k);
                set(shuffle(pool).slice(0, 12));
                refresh(seed + 1);
              }}
            >
              {['Tất cả', 'Đã lưu', 'Đã kiểm tra'][i]} ({pool.length})
            </button>
          );
        })}
      </div>
      {query.isError ? <button onClick={() => void query.refetch()}>Thử lại</button> :
        cards ? <Quiz key={seed} alternatives={cards} cards={cards.filter(c => sample.includes(c.id))} lang={lang} />
          : <p role="status">Đang tải thẻ ôn tập…</p>}
    </section>
  );
}
function Lexicon({ lang, saved, ids }: { lang: Lang; saved: (c: Card) => React.ReactNode; ids: number[] }) {
  const [q, type] = useState('');
  const [only, filter] = useState(false);
  const [page, changePage] = useState(0);
  const result = useTerms<Card>(lang, q, { offset: page * 24, ids: only ? ids.join(',') : undefined });
  useEffect(() => changePage(0), [q, only]);
  const matches = result.data?.items.map(r => r.body) ?? [];
  return (
    <section>
      <h2>Sổ từ và mẫu câu</h2>
      <div className="wl-controls">
        <label>
          <Search size={18} />
          <input
            type="search"
            placeholder="Tìm từ hoặc nghĩa tiếng Việt"
            aria-label="Tìm trong sổ từ"
            value={q}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button aria-pressed={only} onClick={() => filter(!only)}>
          <Bookmark size={16} /> Đã lưu ({ids.length})
        </button>
      </div>
      <p role="status">
        {result.isError ? <button onClick={() => void result.refetch()}>Thử lại</button> : !result.data ? 'Đang tìm…' : matches.length
          ? result.data?.count + ' kết quả'
          : only && !ids.length
            ? 'Chọn biểu tượng đánh dấu trên thẻ để lưu từ.'
            : 'Không có kết quả phù hợp.'}
      </p>
      <div className="wl-controls">
        <button disabled={!page} onClick={() => changePage(page-1)}>Trang trước</button>
        <span>Trang {page+1}</span>
        <button disabled={(page+1)*24 >= (result.data?.count ?? 0)} onClick={() => changePage(page+1)}>Trang sau</button>
      </div>
      <div className="wl-entries">
        {matches.map((c) => (
          <article key={c.id}>
            <div>
              <b lang={lang}>{c[lang]}</b>
              <em>{roman(c, lang)}</em>
              <p>{c.vi}</p>
            </div>
            <AudioButton card={c} lang={lang} />
            {saved(c)}
          </article>
        ))}
      </div>
    </section>
  );
}

function Alphabet({ lang }: { lang: Lang }) {
  const [selected, choose] = useState(0);
  const alphabet = useStudy<AlphabetData>(lang, 'alphabet/1');
  if (alphabet.isError) return <button onClick={() => void alphabet.refetch()}>Tải lại bảng chữ</button>;
  if (!alphabet.data) return <p role="status">Đang mở bảng chữ…</p>;
  const {letters,notes} = alphabet.data;
  const item = letters[selected];
  const pair = (letter: string) =>
    lang === 'ja'
      ? letter + ' ' + String.fromCharCode(letter.charCodeAt(0) + 96)
      : lang === 'en'
        ? letter + ' ' + letter.toLowerCase()
        : letter;

  return (
    <section>
      <h2>{{ ja: 'Hiragana và katakana', en: 'Bảng chữ cái tiếng Anh', ko: 'Hangul · 한글' }[lang]}</h2>
      <p>{notes}</p>
      <div className="wl-letters">
        <div className="wl-study" key={item.id}>
          <small>
            CHỮ {selected + 1}/{letters.length}
          </small>
          <h3 lang={lang}>{pair(item.letter)}</h3>
          <em>{lang === 'en' ? '/' + item.sound + '/' : item.sound}</em>
          <p>
            <b lang={lang}>{item.example}</b> · {item.vi}
          </p>
          <div className="wl-controls">
            <AudioButton card={item} lang={lang} />
            <AudioButton card={item} lang={lang} slow />
          </div>
          <div className="wl-flex">
            <button disabled={!selected} onClick={() => choose(selected - 1)}>
              Trước
            </button>
            <button onClick={() => choose((selected + 1) % letters.length)}>
              {selected + 1 === letters.length ? 'Về đầu' : 'Chữ tiếp'}
            </button>
          </div>
        </div>
        <div className="wl-script">
          {letters.map((letter, i) => (
            <button key={letter.id} aria-pressed={selected === i} onClick={() => choose(i)}>
              <b lang={lang}>{pair(letter.letter)}</b>
              <span>{letter.sound}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Lookup({ lang }: { lang: Lang }) {
  const [params, setParams] = useSearchParams();
  const [q, write] = useState('');
  const translate = params.get('mode') === 'translate';
  return (
    <>
      <div className="wl-controls wl-switch">
        <button aria-pressed={!translate} onClick={() => setParams({})}>
          <Search size={17} />
          Tra từ
        </button>
        <button aria-pressed={translate} onClick={() => setParams({ mode: 'translate' })}>
          Dịch câu
        </button>
      </div>
      {translate ? (
        <Translator initial={q} course={lang} />
      ) : (
        <DictionaryPage lang={lang} q={q} write={write} />
      )}
    </>
  );
}
/** Lesson sentences and dialogue replies, looked up by card id (ids are not array positions). */
const groups = ['Tất cả', 'Làm quen', 'Sinh hoạt', 'Du lịch', 'Học tập và công việc'];
const groupIds = [1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 2, 2, 4, 4, 2, 4, 2, 2, 2, 2, 2, 4, 3, 3, 3, 3, 4, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 4, 4, 4, 1, 3, 4, 4, 4, 4, 2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 1, 4, 4, 4, 4];
function ExploreWorld({ lang, page, onScore, start, end, initial }: { start: number; end: number; initial: number; lang: Lang; page: string; onScore: (id: string, score: number) => void }) {
  const [params, setParams] = useSearchParams();
  const base = courses[lang][2];
  const raw = Number(params.get('unit')) - 1;
  const u = Number.isInteger(raw) && raw >= start && raw < end ? raw : initial;
  const unit = String(u + 1);
  const [group, filter] = useState(0);
  const [meaning, toggle] = useState(true);
  const exercise = params.get('exercise');
  const practice = page === 'practice';
  const topics = useStudy<Card[]>(lang,'topics/' + (levelOfStage(lang, Math.floor(start/6))+1),page === 'topics');
  const dialogue = useStudy<Card[]>(lang, 'dialogue/' + (u+1), page === 'dialogue');
  const exerciseData = useStudy<WorldLesson>(lang, 'lesson/' + (u+1), practice && (exercise === 'listen' || exercise === 'read'));
  const active = practice ? exerciseData : page === 'topics' ? topics : dialogue;
  if (active.isError) return <button onClick={() => void active.refetch()}>Thử lại</button>;
  if (active.isLoading) return <p role="status">Đang tải…</p>;
  const choose = (
    <label className="wl-unit">
      {practice ? 'Chọn bài học' : 'Chọn tình huống'}
      <select value={unit} onChange={(e) => setParams({ unit: e.target.value, ...(exercise ? { exercise } : {}) })}>
        {lessons.map((l, i) => i >= start && i < end && (
          <option key={i} value={i + 1}>
            {i + 1}. {l.title}
          </option>
        ))}
      </select>
    </label>
  );
  if (page === 'topics')
    return (
      <section>
        <h2>Chủ đề</h2>
        <div className="wl-controls wl-switch">
          {groups.map((g, i) => (!i || groupIds.slice(start, end).includes(i)) && (
            <button key={g} aria-pressed={group === i} onClick={() => filter(i)}>
              {g}
            </button>
          ))}
        </div>
        <div className="wl-tiles">
          {lessons.map((l, i) => {
            if (i < start || i >= end || (group && groupIds[i] !== group)) return null;
            const a = topics.data?.[i-start];
            if (!a) return null;
            return (
              <article key={i}>
                <small>{groups[groupIds[i]]}</small>
                <h3>{l.title}</h3>
                <strong>{a[lang]}</strong>
                <p>{a.vi}</p>
                <div className="wl-controls">
                  <Link to={base + '/lessons/' + (i + 1)}>Xem bài →</Link>
                  <Link to={base + '/dialogues?unit=' + (i + 1)}>Hội thoại →</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  if (practice) {
    const url = base + '/skills?unit=' + unit;
    return (
      <section>
        <h2>Kỹ năng</h2>
        {choose}
        {exercise === 'listen' || exercise === 'read' ? (
          <>
            <Link className="wl-back" to={url}>
              ← Chọn kỹ năng
            </Link>
            <Link className="wl-back" to={base + '/lessons/' + unit}>Xem bài chi tiết</Link>
            <h3>{exercise === 'listen' ? 'Luyện nghe' : 'Luyện đọc'}</h3>
            <Quiz
              key={unit + exercise}
              exercise={exercise}
              onFinish={score => onScore(u + '-' + (exercise === 'read' ? 'reading' : 'listening'), Math.round(score * 100 / exerciseData.data!.cards.length))}
              lang={lang}
              cards={exerciseData.data!.cards}
              next={url}
              nextLabel="Chọn kỹ năng"
            />
          </>
        ) : (
          <div className="wl-tiles">
            {(
              [
                [Headphones, 'Luyện nghe', 'Nghe và chọn nghĩa đúng', base + '/listening/' + unit],
                [Mic, 'Luyện nói', 'Nghe mẫu và ghi âm', base + '/speaking/' + unit],
                [BookOpen, 'Luyện đọc', 'Đọc và chọn nghĩa đúng', base + '/reading/' + unit],
                [PenLine, 'Luyện viết', 'Viết lại từ và câu', base + '/writing/' + unit],
              ] as const
            ).map(([Icon, title, desc, to]) => (
              <Link key={title} to={to}>
                <Icon />
                <h3>{title}</h3>
                {desc}
              </Link>
            ))}
          </div>
        )}
      </section>
    );
  }
  const answer = params.get('reply') === '1';
  return (
    <section>
      <h2>Hội thoại</h2>
      {choose}
      <div className="wl-chat">
        {dialogue.data?.slice(0, answer ? 2 : 1).map((c, i) => {
          const id = c.id;
          return (
            <article key={id}>
              <b>{i ? 'B' : 'A'}</b> <AudioButton lang={lang} card={c} />
              <h3>{c[lang]}</h3>
              {roman(c, lang)}
              {meaning && <p>{c.vi}</p>}
            </article>
          );
        })}
      </div>
      <div className="wl-controls">
        <button onClick={() => toggle(!meaning)}>{meaning ? 'Ẩn nghĩa' : 'Hiện nghĩa'}</button>
        <button
          className="wl-primary"
          onClick={() =>
            setParams(answer ? { unit: String((u + 1 === end ? start : u + 1) + 1) } : { unit, reply: '1' })
          }
        >
          {answer ? 'Tình huống tiếp theo' : 'Xem cách trả lời'}
        </button>
      </div>
    </section>
  );
}
