import { ReadPassage } from '../components/readCheck';
import { matchesAnswer } from '../grading';
import {queueProgress} from '../accountProgress';
import { Listen } from '../components/Listen';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RecordVoice, Sound } from './practice';
import type scenes from '../scenes.json';

export function Scene({ level, storage, s }: { level: number; storage: string; s: (typeof scenes)[number] }) {
  const key = storage + '-scene-' + level;
  const [passed, setPassed] = useState<boolean[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || '[false,false,false,false]');
    } catch {
      return [];
    }
  });
  const [step, setStep] = useState(0);
  const [writing, setWriting] = useState('');
  const [feedback, setFeedback] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  const [choices] = useState(() =>
    [s.opts, s.answers].map((list) => {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }),
  );
  const pass = () => {
    const next = passed.slice();
    next[step] = true;
    setPassed(next);
    setShow(true);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      queueProgress('zh',{['scene-'+level+'-'+step]:true},storage);
    } catch {
      setError(true);
    }
  };
  const count = [...writing].filter((c) => /\p{Script=Han}/u.test(c)).length;
  const select = (n: number) => {
    setFeedback('');
    setShow(false);
    setStep(n);
  };
  return (
    <main className="hl-school">
      <Link to={'/learn?level=' + level}>← Về HSK {level}</Link>
      <h1>{s.title}</h1>
      <p>
        Bài tổng hợp HSK {level} · {passed.filter(Boolean).length}/4 kỹ năng đã luyện
      </p>
      <div className="hl-row">
        {['Nghe', 'Đọc', 'Nói', 'Viết'].map((label, i) => (
          <button key={label} aria-pressed={i === step} onClick={() => select(i)}>
            {label}
            {passed[i] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <section key={step} className="hl-card">
        {step === 0 && <Sound text={s.talk} src={'/members/audio/d' + (level - 1) + '.mp3'} />}
        {step === 1 && (
          <p lang="zh" style={{ fontSize: 22, lineHeight: 2, textAlign: 'left' }}>
            {s.text}
          </p>
        )}
        {step === 1 && <ReadPassage lang="zh" text={s.text} />}
        {step < 2 ? (
          <>
            <h2>{step ? s.read : s.listen}</h2>
            <div className="hl-grid">
              {choices[step].map((a) => (
                <button
                  key={a}
                  disabled={show}
                  onClick={() => {
                    if (a === (step ? s.answers : s.opts)[0]) {
                      pass();
                      setFeedback('Chính xác!');
                    } else
                      setFeedback(
                        step
                          ? 'Chưa đúng. Đọc lại và tìm chi tiết liên quan.'
                          : 'Chưa đúng. Hãy nghe lại đoạn hội thoại.',
                      );
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
            <strong role="status">{feedback}</strong>
            {show && (
              <aside className="hl-note">
                {!step && <p lang="zh">{s.talk}</p>}
                {step ? s.vi : s.meaning}
              </aside>
            )}
          </>
        ) : (
          <>
            <h2 lang="zh">{s.say}</h2>
            <Listen text={s.say} />
            <p>{s.prompt}</p>
            {step === 2 ? (
              <RecordVoice text={s.say} lang="zh" done={pass} />
            ) : (
              <>
                <textarea
                  style={{
                    width: '100%',
                    border: '1px solid #a9b7cb',
                    padding: 16,
                    borderRadius: 16,
                    fontSize: 22,
                  }}
                  lang="zh"
                  aria-label="Bài viết"
                  placeholder="在这里写…"
                  value={writing}
                  rows={4}
                  onChange={(e) => {
                    setWriting(e.target.value);
                    setFeedback('');
                    setShow(false);
                  }}
                />
                <small>
                  {count} chữ Hán · Mục tiêu ít nhất {s.min} chữ
                </small>
                <p>
                  Viết lại theo mẫu. Hệ thống so khớp chữ và thứ tự từ. Cách diễn đạt khác có thể vẫn đúng.
                </p>
                <button disabled={!writing.trim()} onClick={() => {
                  const ok = matchesAnswer(writing, s.sample, 'zh');
                  setFeedback(ok ? '✓ Chính xác!' : 'Chưa khớp bài mẫu. Hãy kiểm tra lại.');
                  if (ok) pass();
                }}>Kiểm tra</button>
                <strong role="status">{feedback}</strong>
                <button onClick={() => setShow(!show)}>{show ? 'Ẩn bài mẫu' : 'Xem bài mẫu'}</button>
              </>
            )}
            {show && (
              <aside className="hl-note">
                <strong>Gợi ý trả lời</strong>
                <p lang="zh">{s.sample}</p>
                <Listen text={s.sample} />
              </aside>
            )}
          </>
        )}
        {step < 3 && (
          <button className="hl-main" onClick={() => select(step + 1)}>
            Phần tiếp theo →
          </button>
        )}
        {error && <p role="alert">Trình duyệt không lưu được kết quả.</p>}
        {passed.filter(Boolean).length === 4 && (
          <Link to={'/learn?level=' + Math.min(6, level + 1)}>
            Đã luyện đủ 4 kỹ năng · {level === 6 ? 'Ôn lại HSK 6' : 'Sang HSK ' + (level + 1)} →
          </Link>
        )}
      </section>
    </main>
  );
}
