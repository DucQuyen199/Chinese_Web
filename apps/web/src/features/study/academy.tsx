import { rememberLanguage, currentCourse, rememberCourse, chinesePosition, storageKey } from './courseScope';
import { ReadCheck } from './components/readCheck';
import { matchesAnswer } from './grading';
import {queueProgress,useSyncStatus} from './accountProgress';
import { Examples } from './components/examples';
import { LessonExchange, LessonPicker, SkillTabs } from './components/LessonTools';
import { Listen } from './components/Listen';
import { SiteHeader } from '../../components/navigation/navigation';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, LockKeyhole, LibraryBig } from 'lucide-react';
import { levels, starts } from './courseData';
import { Scene } from './scene';
import type { Materials } from './materials';
import { useStudy, type ChineseLesson } from './studyData';
import { useAuthStore } from '../../stores/auth.store';
import { RecordVoice, Sound, Trace } from './practice';
import { StudyFooter, Pic, icons, scenes } from '../../components/study';
import pictures from '../../data/pictures.json';
import './academy.css';
function WordImage({ word, unit, size }: { word: string; unit: number; size: number }) {
  const icon = (pictures.words as Record<string, string>)[word];
  return icon ? <Pic id={icon} size={size} /> : (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Pic id={pictures.lessons[unit]} size={Math.min(size, 40)} />
      <small>Chủ đề bài</small>
    </span>
  );
}

function toneHint(pinyin: string) {
  const mark = pinyin.normalize('NFD').match(/[\u0304\u0301\u030c\u0300]/)?.[0];
  const labels: Record<string, string> = {
    '\u0304': 'Thanh 1 · Cao, ngang',
    '\u0301': 'Thanh 2 · Đi lên',
    '\u030c': 'Thanh 3 · Xuống rồi lên',
    '\u0300': 'Thanh 4 · Đi xuống',
  };
  return mark ? labels[mark] : 'Thanh nhẹ';
}
const skills = ['Từ vựng', 'Nghe', 'Nói', 'Đọc', 'Viết'];
const routes = ['words', 'listening', 'speaking', 'reading', 'writing'];
function shuffled<T>(items: T[]) {
  const list = items.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[j], list[i]] = [list[i], list[j]];
  }
  return list;
}
function Choice({ answers, done }: { answers: string[]; done: () => void }) {
  const [choices] = useState(() =>
    shuffled([
      answers[0],
      ...shuffled([...new Set(answers.slice(1))].filter((a) => a !== answers[0])).slice(0, 3),
    ]),
  );
  const [picked, set] = useState('');
  return (
    <>
      <div className="hl-grid">
        {choices.map((a) => (
          <button
            key={a}
            className={picked === a ? (a === answers[0] ? 'hl-right' : 'hl-wrong') : ''}
            disabled={picked === answers[0]}
            onClick={() => {
              set(a);
              if (a === answers[0]) done();
            }}
          >
            {a}
          </button>
        ))}
      </div>
      <p role="status">{picked && (picked === answers[0] ? 'Chính xác!' : 'Chưa đúng, thử lại nhé.')}</p>
    </>
  );
}
function TypeHanzi({ text, done }: { text: string; done: () => void }) {
  const [value, setValue] = useState('');
  const [checked, check] = useState(false);
  const correct = matchesAnswer(value, text, 'zh');
  return (
    <form className="type-hanzi" onSubmit={event => {
      event.preventDefault();
      check(true);
      if (correct) done();
    }}>
      <input aria-label="Gõ chữ Hán" lang="zh" autoComplete="off" value={value}
        placeholder="Gõ chữ Hán…" onChange={event => { check(false); setValue(event.target.value); }} />
      <button type="submit" disabled={!value.trim()}>Kiểm tra</button>
      {checked && <p role="status" data-correct={correct}>{correct ? '✓ Chính xác!' : 'Chưa đúng. Kiểm tra lại chữ và thứ tự từ.'}</p>}
    </form>
  );
}

function Compose({ text, done }: { text: string; done: () => void }) {
  const goal = text.replace(/[，、。？！]/g, '');
  const [chars] = useState(() => shuffled([...goal]));
  const [ids, set] = useState<number[]>([]);
  const current = ids.map((i) => chars[i]).join('');
  return (
    <>
      <p>Sắp xếp chữ thành câu theo mẫu đã học.</p>
      <h2 lang="zh">{current || '…'}</h2>
      <div className="hl-row">
        {chars.map((c, i) => (
          <button
            key={i}
            disabled={ids.includes(i)}
            onClick={() => {
              set([...ids, i]);
              if (current + c === goal) done();
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <button onClick={() => set(ids.slice(0, -1))}>Xóa chữ cuối</button>
      {!goal.startsWith(current) && (
        <p>
          Kiểm tra lại trật tự từ. <bdi>{text}</bdi>
        </p>
      )}
    </>
  );
}
export function Academy() {
  const { user, isBootstrapping } = useAuthStore();
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const level = levels.find((l) => l === Number(params.get('level'))) || currentCourse(storageKey(user?.id || 'guest', 'zh'), 'zh') + 1;
  const lesson = Math.min(
    starts[level] - starts[level - 1],
    Math.max(0, parseInt(params.get('lesson') || '0') || 0),
  );
  const locked = !user;
  useEffect(() => {
    if (user) rememberLanguage(user.id, 'zh');
  }, [user?.id]);
  const scene = params.get('scene') === '1';
  const list = useStudy<{t:string; z:string}[]>('zh', 'index/' + level, !locked && !scene);
  const selected = useStudy<ChineseLesson>('zh', 'lesson/' + (starts[level-1] + lesson), !locked && !!lesson && !scene);
  const summary = useStudy<Materials['scenes'][number]>('zh', 'scene/' + level, !locked && scene);
  const error = scene ? summary.error : list.error || selected.error;
  const retry = () => {
    if (scene) void summary.refetch();
    else {
      if (list.isError) void list.refetch();
      if (lesson && selected.isError) void selected.refetch();
    }
  };
  if (isBootstrapping) return <p role="status">Đang mở bài học…</p>;
  if (locked) return <Navigate replace to={'/login?next=' + encodeURIComponent(pathname + search)} />;
  return (
    <>
      <SiteHeader />
      {error ? (
        <main className={lesson ? 'hl-school hl-session' : 'hl-school'}>
          <p role="alert">Chưa tải được bài học.</p>
          <button onClick={retry}>Thử lại</button>
          <Link to={'/login?next=' + encodeURIComponent(pathname + search)}>Đăng nhập lại</Link>
        </main>
      ) : scene && summary.data ? (
        <Scene s={summary.data} key={level} level={level} storage={'hanlearn-hsk-v1-' + user.id} />
      ) : !scene && list.data && (!lesson || selected.data) ? (
        <Course
          key={user.id + level}
          level={level}
          lesson={lesson}
          list={list.data}
          materials={selected.data}
          storage={'hanlearn-hsk-v1-' + (user.id)}
        />
      ) : (
        <main className="hl-school" role="status">
          Đang tải bài học…
        </main>
      )}
      <StudyFooter />
    </>
  );
}
function Course({
  storage,
  list,
  materials,
  level,
  lesson,
}: {
  storage: string;
  list: { t: string; z: string }[];
  materials?: ChineseLesson;
  level: number;
  lesson: number;
}) {
  const sync=useSyncStatus();
  const titles = list.map(u => u.t);
  const [params, go] = useSearchParams();
  const start = starts[level - 1],
    end = starts[level];

  const unit = start + lesson - 1;
  const skill = Math.max(0, routes.indexOf(params.get('mode') || ''));
  const pos = Math.min(10, Math.max(0, parseInt(params.get('item') || '0') || 0));
  const [resume, setResume] = useState(() => chinesePosition(storage, level - 1));
  useEffect(() => {
    const target = new URLSearchParams(params);
    target.set('level', String(level));
    const url = '/learn?' + target.toString();
    rememberCourse(storage, level - 1, lesson ? url : undefined);
    if (!lesson) return;
    setResume(url);
    try {
      localStorage.setItem(storage + '-last', url);
      queueProgress('zh',{last:url},storage);
    } catch {
      setError(true);
    }
  }, [params, lesson, storage, level]);
  const [page, setPage] = useState(0);

  const [saved, setSaved] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storage) || '{}');
    } catch {
      return {};
    }
  });
  const [error, setError] = useState(false);
  const id = (u: number, s: number, i: number) => [u, s, i].join('-');
  const count = (u: number, s: number) =>
    Array.from({ length: 11 }, (_, i) => (saved[id(u, s, i)] ? 1 : 0)).filter(Boolean).length;
  const total = (u: number) => [1, 2, 3, 4].reduce((n, s) => n + count(u, s), 0);
  const jump = (l: number, n = 0, s = skill, i = 0, replace = false) => {
    setPassed('');

    setPage(n ? Math.floor((n - 1) / 12) : l === level && !lesson ? page : 0);
    go({ level: String(l), lesson: String(n), mode: routes[s], item: String(i) }, { replace });
    window.scrollTo(0, 0);
  };
  const key = id(unit, skill, pos);
  const done = () => {
    const next = { ...saved, [key]: true };
    setSaved(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      queueProgress('zh',{[key]:true},storage);
    } catch {
      setError(true);
    }
  };
  const offset = Math.min(page, Math.floor((end - start - 1) / 12)) * 12;
  const u = materials?.unit;
  const items = materials?.words ?? [];
  const sentence = pos === 10;
  const w = sentence && u ? { ...u, a: '/members/audio/s' + unit + '.mp3' } : items[pos];
  const contexts = useStudy<Record<string,string>>('zh','contexts/1', !!lesson);
  const context = w && contexts.data?.[w.z + w.v];
  const answers = sentence ? materials?.alternatives ?? [] : items.map(a => a.v);
  const [passed, setPassed] = useState('');
  function finish() {
    setPassed(key);
    done();
  }
  const passedNow = passed === key;

  return (
    <main className={lesson ? 'hl-school hl-session' : 'hl-school'}>
      {sync && <small role="status">{sync}</small>}
      {error && <p role="alert">Không lưu được tiến độ. Kiểm tra bộ nhớ trình duyệt.</p>}
      {!lesson || !materials || !u ? (
        <>
          <section className="hl-intro hl-cover-intro">
            <img alt="" width="800" height="400" src={'/course-media/level-' + level + '.webp'} />
            <small>TIẾNG TRUNG • HSK 1–6</small>
            <h1>Chọn bài học</h1>
            <p>Chọn cấp độ và kỹ năng, rồi mở bài bạn muốn học.</p>
            {resume.startsWith('/learn?') && (
              <Link to={resume}>
                Tiếp tục bài gần nhất trong khóa <ArrowRight size={17} />
              </Link>
            )}
            <div className="hl-row">
              {levels.map((l) => (
                <button key={l} aria-pressed={l === level} onClick={() => jump(l)}>
                  HSK {l}
                </button>
              ))}
            </div>
          </section>
          <div className="hl-row hl-modes">
            {skills.map((s, i) => (
              <button key={s} aria-pressed={skill === i} onClick={() => jump(level, 0, i)}>
                <Pic id={icons[i]} size={23} />
                {s}
              </button>
            ))}
          </div>
          <Link className="hl-note" to={'/learn?scene=1&level=' + level}>
            <Pic id={scenes[level - 1]} size={26} /> Bài tổng hợp HSK {level} · Hội thoại và đọc hiểu{' '}
            <ArrowRight size={17} />
          </Link>
          <h2 id="hl-list">
            HSK {level} · {end - start} bài
          </h2>
          <div className="hl-row hl-pages" aria-label="Nhóm bài học">
            {Array.from({ length: Math.ceil((end - start) / 12) }, (_, n) => (
              <button key={n} aria-pressed={n * 12 === offset} onClick={() => setPage(n)}>
                Bài {n * 12 + 1}–{Math.min(end - start, n * 12 + 12)}
              </button>
            ))}
          </div>
          <div className="hl-grid hl-lessons">
            {titles.slice(0, offset + 12).map((title, i) =>
              i < offset ? null : (
                <button
                  className={'hl-unit' + (!list[i] ? ' hl-locked' : '')}
                  key={start + i}
                  onClick={() => jump(level, i + 1)}
                >
                  <Pic id={pictures.lessons[start + i]} size={45} />
                  <small>
                    BÀI {i + 1} ·{' '}
                    {!list[i] ? 'ĐÃ KHÓA' : total(start + i) + '/44 hoạt động'}
                  </small>
                  <strong>{title}</strong>
                  {list[i] ? (
                    <>
                      <span lang="zh">{list[i].z}</span>
                      <progress value={total(start + i)} max={44} />
                    </>
                  ) : (
                    <span>
                      <LockKeyhole size={15} /> Đăng nhập để học
                    </span>
                  )}
                </button>
              ),
            )}
          </div>
        </>
      ) : (
        <>
          <div className="hl-title">
            <button
              onClick={() => {
                jump(level);
                setPage(Math.floor((lesson - 1) / 12));
              }}
            >
              <LibraryBig size={17} /> HSK {level} · Danh sách bài
            </button>
            <h1>
              Bài {lesson} · {u.t}
            </h1>
          </div>
          <LessonPicker index={lesson - 1} start={0} end={list.length} titles={titles}
            change={j => jump(level, j + 1, skill)} />
          <SkillTabs active={skill} total={11} counts={skills.map((_,n)=> count(unit,n))}
            onSelect={n => jump(level,lesson,n)} />
          <div className="hl-row hl-steps" aria-label="Chọn từ hoặc câu mẫu">
            {[...items, u].map((_, i) => (
              <button key={i} aria-pressed={pos === i} onClick={() => jump(level, lesson, skill, i, true)}>
                {i === 10 ? 'Câu mẫu' : i + 1}
                {saved[id(unit, skill, i)] && <Check size={13} />}
              </button>
            ))}
          </div>
          <section
            key={key}
            className={'hl-card hl-current' + (skill === 4 && !sentence ? ' hl-tracing' : '')}
          >
            <div className="hl-model">
              <small>
                {skills[skill].toUpperCase()} · {sentence ? 'CÂU MẪU' : 'TỪ ' + (pos + 1) + ' / 10'}
              </small>
              {skill === 1 && <p>Nghe và chọn {sentence ? 'nghĩa của câu' : 'chữ Hán tương ứng'}.</p>}
              {(skill !== 1 || passedNow) && !(skill === 4 && sentence && !passedNow) && (
                <>
                  {(skill === 0 || skill === 2 || passedNow) && (
                    sentence ? <Pic id={pictures.lessons[unit]} size={48} /> : <WordImage word={w.z} unit={unit} size={70} />
                  )}
                  <h2 lang="zh" className={sentence ? '' : 'hl-word'}>
                    {w.z}
                  </h2>
                </>
              )}
              {(passedNow ||
                skill === 0 ||
                skill === 2 ||
                (!sentence && skill === 4) ||
                (skill === 3 && context)) && (
                <div className="hl-pinyin">
                  <b>{w.p.replace(/ ([，。？！、])/g, '$1')}</b>
                  {!sentence && w.z.length === 1 && (skill === 0 || skill === 2 || passedNow) && (
                    <span>{toneHint(w.p)}</span>
                  )}
                </div>
              )}
              {context && skill !== 1 && <p>{context}</p>}
              {((skill !== 1 && skill !== 3) || passedNow) && <p>{w.v}</p>}
              {(skill !== 3 || passedNow) && <Sound text={w.z} />}
              {!sentence && skill === 0 && (
                <button onClick={() => jump(level, lesson, 0, 10, true)}>Xem câu mẫu của bài</button>
              )}
              {skill === 0 && (
                <button className="hl-main" onClick={() => jump(level, lesson, 1, pos)}>
                  Luyện nghe mục này
                </button>
              )}
              {skill === 1 && (
                <Choice
                  answers={
                    sentence
                      ? [w.v, ...answers]
                      : [w.z, ...items.filter((a) => a.p !== w.p).map((a) => a.z)]
                  }
                  done={finish}
                />
              )}
              {skill === 2 && <RecordVoice lang="zh" text={w.z} done={finish} />}
              {skill === 3 && (
                <>
                  <ReadCheck text={w.z} lang="zh" />
                  <p>Chọn nghĩa phù hợp.</p>
                  <Choice answers={[w.v, ...answers]} done={finish} />
                </>
              )}
              {skill === 4 && <>
                <TypeHanzi text={w.z} done={finish} />
                {sentence ? <Compose text={w.z} done={finish} /> : <Trace word={w.z} done={finish} />}
              </>}
              {skill > 0 && passedNow && <strong role="status">✓ Đã hoàn thành</strong>}
            </div>
            {(skill === 0 || (sentence && passedNow)) && (
              <aside className={'hl-examples' + (sentence ? '' : ' hl-desktop-example')}>
                {!sentence && (
                  <div className="hl-sample">
                    <small>CÂU MẪU CỦA BÀI</small>
                    <h2 lang="zh">{u.z} <Listen text={u.z} compact /></h2>
                    <b>{u.p.replace(/ ([，。？！、])/g, '$1')}</b>
                    <p>{u.v}</p>
                  </div>
                )}
                <strong>Ghi nhớ</strong>
                <p>{materials.note}</p>
                <Examples rows={materials.examples} />
              </aside>
            )}
            {sentence && skill === 0 && (
              <aside className="hl-lesson-words">
                <strong>Từ vựng trong bài</strong>
                {items.map((word, i) => (
                  <button key={word.a} onClick={() => jump(level, lesson, 0, i, true)}>
                    <span lang="zh">{word.z}</span>
                    <span>{word.p}</span>
                    <span>{word.v}</span>
                  </button>
                ))}
              </aside>
            )}
          </section>
          {total(unit) === 44 && (
            <p className="hl-note">
              Hoàn thành cả 4 kỹ năng của bài {lesson}. Bạn có thể luyện lại bất kỳ mục nào.
            </p>
          )}
          <div className="hl-row hl-next">
            <button disabled={!pos} onClick={() => jump(level, lesson, skill, pos - 1, true)}>
              Quay lại
            </button>
            <button
              className="hl-main"
              onClick={() =>
                pos < 10
                  ? jump(level, lesson, skill, pos + 1, true)
                  : skill < 4
                    ? jump(level, lesson, skill + 1)
                    : lesson < end - start
                      ? jump(level, lesson + 1, 0)
                      : go({ scene: '1', level: String(level) })
              }
            >
              {pos < 10
                ? skill && !saved[key]
                  ? 'Bỏ qua'
                  : pos === 9
                    ? 'Câu mẫu'
                    : 'Tiếp theo'
                : skill < 4
                  ? 'Luyện ' + skills[skill + 1].toLowerCase()
                  : lesson < end - start
                    ? 'Bài tiếp theo'
                    : 'Bài tổng hợp'}{' '}
              <ArrowRight size={16} />
            </button>
          </div>
          {!skill && (
            <>
              {materials.exchange && <LessonExchange lang="zh" lines={materials.exchange.zh}
                vi={materials.exchange.vi} title={u.t} />}
              <h2>Ôn nhanh</h2>
              <div className="hl-grid">
                {items.map((x, i) => (
                  <button key={x.a} onClick={() => jump(level, lesson, 0, i, true)}>
                    <small>HSK {x.l}</small>
                    <WordImage word={x.z} unit={unit} size={28} />
                    {x.z} · {x.p} · {x.v}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
