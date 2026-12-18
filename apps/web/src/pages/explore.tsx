import { useEffect, useState } from 'react';
import { ArrowRight, Search, LockKeyhole, ChevronRight, RefreshCw } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { SiteHeader } from '../components/navigation';
import { icons, paths, labels, Pic, scenes, StudyFooter } from '../components/study';
import { Examples } from '../components/examples';
import { useMaterials, type Materials } from '../materials';
import { levels, starts } from '../courseData';
import pictures from '../pictures.json';
import { useAuthStore } from '../stores/auth.store';
import { Sound } from './practice';
import { Listen } from '../components/Listen';
import { Translator } from './translate';
import './academy.css';

const pages: Record<string, [string, string]> = {
  '/skills': ['Luyện kỹ năng', 'Chọn một bài để luyện nghe, nói, đọc hoặc viết.'],
  '/topics': ['Học theo chủ đề', 'Tìm mẫu câu theo tình huống bạn thường gặp.'],
  '/dictionary': ['Tra từ tiếng Trung', 'Tra chữ Hán, pinyin, nghĩa tiếng Việt hoặc dịch câu hai chiều.'],
  '/dialogues': ['Hội thoại', 'Thử trả lời từng câu rồi luyện nghe đoạn hội thoại dài hơn.'],
};
const levelOf = (i: number) => starts.findIndex((n) => n > i);
const locationOf = (i: number) => 'level=' + levelOf(i) + '&lesson=' + (i - starts[levelOf(i) - 1] + 1);
const lessonLabel = (i: number) => 'HSK ' + levelOf(i) + ' · Bài ' + (i - starts[levelOf(i) - 1] + 1);
const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s]/g, '')
    .replace(/đ/g, 'd');
const Art = ({ level }: { level: number }) => (
  <img className="ex-art" src={'/course-media/level-' + level + '.webp'} alt="" width="800" height="400" />
);
type Data = { data: Materials };

function Skills({ data }: Data) {
  const [level, choose] = useState(1);
  const [unit, setUnit] = useState(0);
  return (
    <>
      <div className="ex-filter">
        {levels.map((n) => (
          <button
            key={n}
            aria-pressed={level === n}
            onClick={() => {
              choose(n);
              setUnit(starts[n - 1]);
            }}
          >
            HSK {n}
          </button>
        ))}
      </div>
      <div className="ex-select">
        <Art level={level} />
        <label>
          Chọn bài luyện
          <select value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
            {data.titles.slice(starts[level - 1], starts[level]).map((title, i) => {
              const n = starts[level - 1] + i;
              return (
                <option key={n} value={n}>
                  {i + 1}. {title}
                  {data.units[n] ? '' : ' · Cần đăng nhập'}
                </option>
              );
            })}
          </select>
        </label>
      </div>
      <div className="ex-grid ex-skills">
        {labels.slice(1).map((name, i) => (
          <Link key={name} to={'/learn?' + locationOf(unit) + '&mode=' + paths[i + 1]}>
            <Pic id={icons[i + 1]} size={48} />
            <div>
              <strong>Luyện {name.toLowerCase()}</strong>
              <span>
                {
                  [
                    'Nghe giọng mẫu và chọn chữ Hán.',
                    'Ghi âm, nghe lại và so với giọng mẫu.',
                    'Chọn nghĩa của từ và câu.',
                    'Tập viết theo nét và sắp xếp câu.',
                  ][i]
                }
              </span>
            </div>
            {data.units[unit] ? <ArrowRight size={18} /> : <LockKeyhole aria-label="Đăng nhập" size={18} />}
          </Link>
        ))}
      </div>
    </>
  );
}
const themes: [string, number[]][] = [
  ['Đời sống', [0, 1, 2, 3, 4, 7, 9, 10, 11, 12, 14, 22, 24, 25, 28, 45, 53, 54, 55, 57, 108]],
  ['Ăn uống', [6, 33, 34, 39, 44, 46, 65, 98]],
  ['Đi lại', [8, 13, 19, 21, 29, 35, 38, 41, 43, 47, 49, 50, 60, 63, 67, 76, 81, 86, 92, 93, 99, 114]],
  ['Học tập', [16, 17, 20, 32, 48, 52, 58, 59, 61, 62, 71, 75, 88, 90, 100, 105, 109, 113, 115, 116, 118]],
  [
    'Công việc',
    [18, 23, 31, 40, 42, 51, 64, 68, 72, 78, 79, 83, 84, 85, 89, 96, 101, 102, 103, 104, 106, 117, 119],
  ],
  [
    'Giao tiếp',
    [5, 15, 26, 27, 30, 36, 37, 56, 66, 69, 70, 73, 74, 77, 80, 82, 87, 91, 94, 95, 97, 107, 110, 111, 112],
  ],
];
function Topics({ data }: Data) {
  const [cat, select] = useState(0);
  return (
    <>
      <div className="ex-filter">
        {themes.map(([name], i) => (
          <button key={name} aria-pressed={cat === i} onClick={() => select(i)}>
            {name}
          </button>
        ))}
      </div>
      <div className="ex-grid ex-topics">
        {themes[cat][1].map((n) => (
          <Link key={n} to={'/learn?' + locationOf(n) + '&item=10'}>
            <Pic id={pictures.lessons[n]} size={40} />
            <div>
              <small>{lessonLabel(n)}</small>
              <strong>{data.titles[n]}</strong>
              {data.units[n] ? <span lang="zh-CN">{data.units[n].z}</span> : <span>Đăng nhập để học</span>}
            </div>
            {data.units[n] ? <ChevronRight size={18} /> : <LockKeyhole size={17} />}
          </Link>
        ))}
      </div>
    </>
  );
}
function Dictionary({ data }: Data) {
  const [params, go] = useSearchParams();
  const translating = params.get('mode') === 'translate';
  const q = params.get('q') || '';
  return (
    <>
      <div className="ex-filter">
        <button aria-pressed={!translating} onClick={() => go(q ? { q } : {})}>
          Tra từ
        </button>
        <button
          aria-pressed={translating}
          onClick={() => go(q ? { mode: 'translate', q } : { mode: 'translate' })}
        >
          Dịch câu
        </button>
      </div>
      {translating ? <Translator initial={q} /> : <WordList data={data} />}
    </>
  );
}
function WordList({ data }: Data) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [params, go] = useSearchParams();
  const q = params.get('q') || '';
  const needle = clean(q);
  const [limit, setLimit] = useState(12);
  const [opened, open] = useState<number | null>(null);
  type Hit = { w: { z: string; p: string; v: string; t?: string; a?: string }; i: number; rank: number };
  type Result = { q: string; items: Hit[]; count: number; total: number; error?: boolean };
  const [result, setResult] = useState<Result>();
  const [attempt, retry] = useState(0);
  const current = result?.q === q ? result : undefined;
  const loaded = current?.items.length ?? 0;
  const needPage = !current || (!current.error && loaded < Math.min(limit, current.count));
  useEffect(() => {
    if (!needPage) return;
    const controller = new AbortController();
    let timeout: number | undefined;
    const timer = window.setTimeout(
      async () => {
        timeout = window.setTimeout(() => controller.abort(), 6000);
        try {
          const params = new URLSearchParams({ q: q.slice(0, 100), page: String(loaded / 24) });
          const response = await fetch('/api/v1/dictionary?' + params, { signal: controller.signal });
          if (!response.ok) throw Error('Dictionary unavailable');
          const page: Result = await response.json();
          if (!Array.isArray(page.items) || (!page.items.length && page.count > loaded))
            throw Error('Invalid page');
          if (active)
            setResult((prev) => ({
              ...page,
              q,
              items: [...(prev?.q === q ? prev.items : []), ...page.items],
            }));
        } catch {
          if (active)
            setResult((prev) => ({
              ...((prev?.q === q && prev) || { q, items: [], count: 0, total: 0 }),
              error: true,
            }));
        } finally {
          window.clearTimeout(timeout);
        }
      },
      loaded ? 0 : 280,
    );
    let active = true;
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [q, loaded, needPage, attempt]);
  const lessons: Hit[] = data.deck
    .map((w, i) => ({ w, i, fields: [w.z, clean(w.p), clean(w.v)] }))
    .filter((x) => x.fields.some((f) => f.includes(needle)))
    .map(({ w, i, fields }) => ({
      w,
      i,
      rank:
        !needle || w.z === needle
          ? 0
          : fields.includes(needle)
            ? 1
            : fields.some((f) => f.startsWith(needle))
              ? 2
              : 3,
    }));
  const matches = [...lessons, ...(current?.items ?? [])].sort((a, b) => a.rank - b.rank);
  const count = lessons.length + (current?.count ?? 0);
  function change(value: string) {
    setLimit(12);
    open(null);
    go(value ? { q: value } : {}, { replace: true });
  }
  return (
    <>
      <label className="ex-search">
        <Search size={21} />
        <input
          aria-label="Tra từ"
          type="search"
          maxLength={100}
          placeholder="Thử tìm 茶, chá, trà"
          value={q}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <div className="ex-filter">
        {['茶', '电影', 'bố', 'máy bay'].map((word) => (
          <button key={word} aria-pressed={q === word} onClick={() => change(word)}>
            {word}
          </button>
        ))}
        {q && <button onClick={() => change('')}>Xóa tìm kiếm</button>}
      </div>
      {(needle || current?.error) && (
        <p role="status">
          {current?.error ? (
            <>
              Không tải được thêm kết quả.{' '}
              <button
                onClick={() => {
                  setResult((prev) => prev && { ...prev, error: false });
                  retry((n) => n + 1);
                }}
              >
                Tải lại từ điển
              </button>
            </>
          ) : !current ? (
            'Đang tra từ…'
          ) : needle ? (
            count.toLocaleString('vi-VN') + ' kết quả'
          ) : null}
        </p>
      )}
      <div className="ex-grid ex-words">
        {matches.slice(0, limit).map(({ w, i }) => {
          if (i < 0)
            return (
              <article className="dictionary-entry" key={i}>
                <Listen text={w.z} pinyin={w.p} compact />
                <strong lang="zh-CN">
                  {w.z}
                  {w.t !== w.z && <span lang="zh-TW">{w.t}</span>}
                </strong>
                <em>{w.p}</em>
                <span>{w.v}</span>
              </article>
            );
          const unit = Math.floor(i / 10);
          const example =
            opened === i &&
            [data.units[unit], ...data.examples[unit], ...data.units, ...data.examples.flat()].find(
              (e) =>
                e.z.includes(w.z) &&
                (!['过', '得', '长', '还', '只', '地'].includes(w.z) || e.p.split(/[ ，。？]/).includes(w.p)),
            );
          return (
            <details
              key={i + '-' + needle}
              open={opened === i}
              onToggle={(e) => {
                if (e.currentTarget.open) open(i);
                else open((n) => (n === i ? null : n));
              }}
            >
              <summary>
                <Pic id={(pictures.words as Record<string, string>)[w.z]} size={34} />
                <div>
                  <strong lang="zh-CN">{w.z}</strong>
                  <em>{w.p}</em>
                  <span>{w.v}</span>
                </div>
                <ChevronRight size={17} />
              </summary>
              {opened === i && w.a && <Sound text={w.z} src={w.a} />}
              {example && (
                <div className="ex-usage">
                  <b lang="zh-CN">{example.z}</b> <Listen text={example.z} compact />
                  <em>{example.p.replace(/ ([，。？！、])/g, '$1')}</em>
                  <span>{example.v}</span>
                </div>
              )}
              <Link to={'/learn?' + locationOf(unit) + '&item=' + (i % 10)}>
                {lessonLabel(unit)} <ArrowRight size={16} />
              </Link>
            </details>
          );
        })}
      </div>
      {limit < count && (
        <button
          className="ex-more"
          disabled={needPage || current?.error}
          onClick={() => setLimit(limit + 12)}
        >
          Xem thêm từ
        </button>
      )}
      {data.deck.length === 30 && (
        <Link className="ex-open" to={'/login?next=' + encodeURIComponent('/dictionary?' + params)}>
          Đăng nhập để học 1.500 từ HSK có âm thanh <ArrowRight size={16} />
        </Link>
      )}
    </>
  );
}
function Dialogues({ data }: Data) {
  const [unit, choose] = useState(0);
  return (
    <>
      <section className="ex-dialog">
        <div>
          <label>
            Chọn tình huống
            <select value={unit} onChange={(e) => choose(Number(e.target.value))}>
              {data.units.map((u, i) => (
                <option key={i} value={i}>
                  {lessonLabel(i)} · {u.t}
                </option>
              ))}
            </select>
          </label>
          <Examples rows={data.examples[unit]} practice key={unit} />
          <button className="ex-cycle" onClick={() => choose((unit + 1) % data.units.length)}>
            <RefreshCw size={15} /> Đoạn tiếp theo
          </button>
        </div>
        <Art level={levelOf(unit)} />
      </section>
      <h2>Bài hội thoại tổng hợp</h2>
      <div className="ex-grid ex-skills">
        {['Hẹn bạn đi ăn', 'Đổi lịch cuối tuần', 'Học nhóm', 'Sự kiện cộng đồng'].map((t, i) => (
          <Link key={t} to={'/learn?scene=1&level=' + (i + 1)}>
            <Pic id={scenes[i]} size={44} />
            <div>
              <small>HSK {i + 1}</small>
              <strong>{t}</strong>
              <span>{data.scenes[i] ? 'Nghe và trả lời câu hỏi' : 'Đăng nhập để luyện tập'}</span>
            </div>
            {data.scenes[i] ? <ArrowRight size={17} /> : <LockKeyhole size={17} />}
          </Link>
        ))}
      </div>
    </>
  );
}
export function Explore() {
  const { pathname } = useLocation();
  const page = pathname.toLowerCase().replace(/\/$/, '');
  const [title, sub] = pages[page];
  const { data, isError, refetch } = useMaterials();
  const user = useAuthStore((s) => s.user);
  const Content =
    page === '/dictionary' ? Dictionary : page === '/topics' ? Topics : page === '/skills' ? Skills : Dialogues;
  return (
    <>
      <SiteHeader />
      <main className="ex-page">
        <small>HANLEARN · HSK 1–6</small>
        <h1>{title}</h1>
        <p>{sub}</p>
        {isError ? (
          <button onClick={() => void refetch()}>Tải lại</button>
        ) : data ? (
          <Content key={user?.id || 'trial'} data={data} />
        ) : (
          <p role="status">Đang tải…</p>
        )}
      </main>
      <StudyFooter />
    </>
  );
}
