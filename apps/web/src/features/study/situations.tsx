import { SituationImage } from '../../components/study';
import { ReadCheck } from './components/readCheck';
import { matchesAnswer } from './grading';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Headphones, Mic, PenLine } from 'lucide-react';
import catalog from '../../data/situationCatalog.json';
import type scripts from '../../../catalog/situations.json';
import { useStudy } from './studyData';
import { saveSituation, situationMarks, useSyncStatus } from './accountProgress';
import { codes, courses } from './worldProgress';
import { useAuthStore } from '../../stores/auth.store';
import { Listen } from './components/Listen';
import { NotFoundPage } from '../../components/states';
import { RecordVoice } from './practice';
import '../catalog/components/situations.css';

type Code = (typeof codes)[number];
const modes = [['Nghe', Headphones], ['Nói', Mic], ['Đọc', BookOpen], ['Viết', PenLine]] as const;
const clean = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\p{P}/gu, '').trim().replace(/\s+/gu, ' ');
const mark = (id: number, skill: number, line: number) => ['situ', id, skill, line].join('-');

export default function SituationPage() {
  const params = useParams();
  const user = useAuthStore(s => s.user);
  const lang = codes.find(code => code === params.lang);
  const course = catalog.findIndex(item => item.slug === params.slug);
  if (!user || !lang || course < 0 || !/^[1-4]$/.test(params.unit || '')) return <NotFoundPage />;
  const id = course * 4 + Number(params.unit) - 1;
  return <Lesson key={user.id + lang + id} lang={lang} user={user.id} id={id} />;
}

function Lesson({ user, lang, id }: { user: string; lang: Code; id: number }) {
  const course = catalog[Math.floor(id / 4)];
  const unit = id % 4;
  const query = useStudy<typeof scripts[number]>(lang, 'situation/' + (id + 1));
  const [marks, setMarks] = useState(() => situationMarks(user, lang));
  const [warning, warn] = useState(false);
  const sync = useSyncStatus();
  const first = Array.from({ length: 16 }, (_, n) => n).find(n => !marks[mark(id, Math.floor(n / 4), n % 4)]) ?? 0;
  const [position, go] = useState(first);
  const skill = Math.floor(position / 4);
  const index = position % 4;
  if (query.isError) return <button onClick={() => void query.refetch()}>Tải lại tình huống</button>;
  if (!query.data) return <p role="status">Đang tải tình huống…</p>;
  const lines = query.data;
  const completed = (m: number) => lines.filter((_, n) => marks[mark(id, m, n)]).length;
  const count = modes.reduce((total, _, m) => total + completed(m), 0);
  const base = '/situations/' + lang + '/' + course.slug + '/';
  const home = courses[lang][2] + '#situations';
  function pass() {
    const k = mark(id, skill, index);
    setMarks(old => ({ ...old, [k]: true }));
    try { saveSituation(user, lang, k); } catch { warn(true); }
  }
  return (
    <article className="situ">
      <Link to={home}><ArrowLeft size={16} /> {courses[lang][0]} · Khóa giao tiếp</Link>
      <header>
        <SituationImage slug={course.slug} unit={unit} size={84} />
        <small>{course.title} · Bài {unit + 1}/4</small>
        <h1>{course.units[unit]}</h1>
        <progress max={16} value={count} aria-label="Tiến độ bài" />
        <p role="status">{count}/16 hoạt động{warning ? ' · Chưa lưu được trên thiết bị' : sync && ' · ' + sync}</p>
      </header>
      <div className="situ-tabs">
        {modes.map(([name, Icon], m) => (
          <button key={name} aria-pressed={skill === m} onClick={() => {
            const next = lines.findIndex((_, n) => !marks[mark(id, m, n)]);
            go(m * 4 + Math.max(0, next));
          }}>
            <Icon size={19} />{name} <small>{completed(m)}/4</small>
          </button>
        ))}
      </div>
      <Exercise key={position} {...{ lang, lines, skill, index, pass }} />
      <div className="situ-nav">
        <button disabled={position === 0} onClick={() => go(position - 1)}>Trước</button>
        {position < 15 ? (
          <button className="situ-primary" onClick={() => go(position + 1)}>
            {index === 3 ? 'Luyện ' + modes[skill + 1][0].toLowerCase() : 'Câu tiếp'} <ArrowRight size={16} />
          </button>
        ) : count < 16 ? (
          <button className="situ-primary" onClick={() => go(first)}>Làm tiếp phần còn thiếu</button>
        ) : (
          <Link className="situ-primary" to={unit === 3 ? home : base + (unit + 2)}>
            {unit === 3 ? 'Chọn khóa khác' : 'Bài tiếp theo'} <ArrowRight size={16} />
          </Link>
        )}
      </div>
      <details>
        <summary>Xem hội thoại song ngữ</summary>
        {lines.map((line, n) => (
          <div key={line.vi} className="situ-line">
            <b lang={lang}>{n % 2 ? 'B' : 'A'} · {line[lang]}</b>
            <p>{line.vi}</p><Listen text={line[lang]} lang={lang} />
          </div>
        ))}
      </details>
      <details>
        <summary>Danh sách bài trong khóa</summary>
        {course.units.map((title, n) => (
          <Link key={title} to={base + (n + 1)} aria-current={unit === n ? 'page' : undefined}>{n + 1}. {title}</Link>
        ))}
      </details>
    </article>
  );
}

function Exercise({ lang, lines, skill, index, pass }: {
  lang: Code; lines: typeof scripts[number]; skill: number; index: number; pass: () => void;
}) {
  const line = lines[index];
  const [answer, setAnswer] = useState('');
  const [heard, setHeard] = useState(false);
  const [result, setResult] = useState<'right' | 'wrong'>();
  const [choices] = useState(() => {
    const shuffled = lines.map(l => l.vi);
    for (let n = shuffled.length - 1; n > 0; n--) {
      const j = Math.floor(Math.random() * (n + 1));
      [shuffled[n], shuffled[j]] = [shuffled[j], shuffled[n]];
    }
    return shuffled;
  });
  function check(ok: boolean) {
    setResult(ok ? 'right' : 'wrong');
    if (ok) pass();
  }
  return (
    <section className="situ-task">
      <small>Câu {index + 1}/4 · Vai {index % 2 ? 'B' : 'A'}</small>
      <h2>{['Nghe và chọn nghĩa đúng', 'Nghe rồi nói theo', 'Đọc và chọn nghĩa đúng', 'Viết lại câu mẫu'][skill]}</h2>
      {(skill === 1 || skill === 2) && <h3 lang={lang}>{line[lang]}</h3>}
      {(skill === 1 || skill === 3) && <p>{line.vi}</p>}
      {skill !== 2 && <div className="situ-audio">
        <Listen lang={lang} text={line[lang]} onPlay={() => setHeard(true)} />
        <Listen lang={lang} text={line[lang]} slow onPlay={() => setHeard(true)} />
      </div>}
      {(skill === 0 || skill === 2) && <div className="situ-answers">
        {choices.map(text => (
          <button key={text} aria-pressed={answer === text} disabled={result === 'right' || (skill === 0 && !heard)}
            onClick={() => { setAnswer(text); check(text === line.vi); }}>{text}</button>
        ))}
      </div>}
      {skill === 1 && result !== 'right' && <RecordVoice text={line[lang]} lang={lang} done={() => check(true)} />}
      {skill === 2 && <ReadCheck text={line[lang]} lang={lang} />}
      {skill === 3 && <>
        <form onSubmit={e => { e.preventDefault(); check(matchesAnswer(answer, line[lang], lang)); }}>
          <input aria-label="Câu trả lời" autoComplete="off" lang={lang} value={answer}
            placeholder={'Viết bằng ' + courses[lang][0].toLowerCase()}
            onChange={e => { setAnswer(e.target.value); setResult(undefined); }} />
          <button disabled={!clean(answer)} className="situ-primary">Kiểm tra</button>
        </form>
        <details><summary>Xem câu mẫu</summary><b lang={lang}>{line[lang]}</b></details>
      </>}
      <p role="status">{result === 'right' ? <><CheckCircle2 size={18} />
        {skill === 1 ? 'Đọc đúng nội dung!' : 'Chính xác!'} {line[lang]}</> :
        result === 'wrong' ? 'Chưa khớp với câu mẫu. Hãy thử lại.' : ''}</p>
    </section>
  );
}
