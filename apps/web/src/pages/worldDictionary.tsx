import { useEffect, useRef, useState } from 'react';
import { Search, Volume2 } from 'lucide-react';
import { courses, type Lang } from '../worldProgress';
import { claimAudio } from '../mandarin';
import lessons from '../world.json';
import scripts from '../scripts.json';

type Entry = {
  id: number;
  word: string;
  reading: string;
  roman: string;
  pos: string;
  meaning: string;
  source: 'wiki' | 'krdict' | 'jmdict';
};
type Result = { items: Entry[]; more: boolean; total: number };
const examples = {
  en: ['apple', 'friend', 'school'],
  ja: ['学校', '猫', 'ありがとう'],
  ko: ['학교', '친구', '사랑'],
};
const locale = { en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' };
const cards = lessons.flatMap((l) => l.cards);
function simplify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replace(/[\p{P}\s]/gu, '');
}
function prioritize(entries: Entry[], q: string) {
  const value = simplify(q);
  const rank = (e: Entry) =>
    simplify(e.word) === value
      ? 0
      : simplify(e.reading) === value || simplify(e.roman) === value
        ? 1
        : simplify(e.meaning).startsWith(value)
          ? 2
          : 3;
  return entries.sort((a, b) => rank(a) - rank(b));
}

function Definition({ entry: e, lang }: { entry: Entry; lang: Lang }) {
  const [translation, set] = useState('');
  const [loading, wait] = useState(false);
  const [notice, notify] = useState('');
  const stop = useRef<() => void>();
  useEffect(() => () => stop.current?.(), []);
  async function say() {
    stop.current?.();
    notify('');
    const card = cards.find(
      (c) => c[lang].toLowerCase().replace(/[.!?。！？]$/, '') === e.word.toLowerCase(),
    );
    if (card) {
      const audio = new Audio('/voices/' + lang + '/' + card.id + '.mp3');
      const release = claimAudio(() => audio.pause());
      stop.current = () => {
        audio.pause();
        release();
      };
      audio.onended = release;
      try {
        await audio.play();
        return;
      } catch {
        release();
      }
    }
    if (!window.speechSynthesis) {
      notify('Trình duyệt chưa hỗ trợ giọng đọc.');
      return;
    }
    const u = new SpeechSynthesisUtterance(e.word);
    u.lang = locale[lang];
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === u.lang) || voices.find((v) => v.lang.startsWith(lang));
    if (voices.length && !voice) {
      notify('Thiết bị chưa cài giọng ' + courses[lang][0].toLowerCase() + '.');
      return;
    }
    if (voice) u.voice = voice;
    const release = claimAudio(() => speechSynthesis.cancel());
    let playing = true;
    stop.current = () => {
      if (playing) speechSynthesis.cancel();
      release();
    };
    u.onend = () => {
      playing = false;
      release();
    };
    u.onerror = (err) => {
      playing = false;
      release();
      if (!['canceled', 'interrupted'].includes(err.error)) notify('Không phát được giọng đọc.');
    };
    speechSynthesis.speak(u);
  }
  async function translate() {
    wait(true);
    notify('');
    try {
      const response = await fetch('/api/v1/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: 'en',
          text: e.meaning.split(' · ').slice(0, 3).join(', ').slice(0, 200),
        }),
      });
      if (!response.ok) throw Error();
      set((await response.json()).text);
    } catch {
      notify('Chưa dịch được. Hãy thử lại sau.');
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <button className="wl-sound" aria-label={'Nghe ' + e.word} onClick={say}>
        <Volume2 size={17} />
      </button>
      <h3 lang={lang}>{e.word}</h3>
      <em>{[e.reading, e.roman, e.pos].filter(Boolean).join(' · ')}</em>
      <p lang={e.source === 'jmdict' ? 'en' : 'vi'}>{e.meaning}</p>
      {e.source === 'jmdict' &&
        (translation ? (
          <p>
            <b>Dịch máy · </b>
            {translation}
          </p>
        ) : (
          <button disabled={loading} onClick={translate}>
            {loading ? 'Đang dịch…' : 'Dịch nghĩa sang tiếng Việt'}
          </button>
        ))}
      {notice && <p role="status">{notice}</p>}
    </article>
  );
}
export function DictionaryPage({
  lang,
  q,
  write,
}: {
  lang: Lang;
  q: string;
  write: (value: string) => void;
}) {
  const [page, move] = useState(0);
  const [result, set] = useState<Result>();
  const [error, warn] = useState(false);
  const [attempt, retry] = useState(0);
  const change = (s: string) => {
    write(s);
    move(0);
  };
  useEffect(() => {
    const c = new AbortController();
    set(undefined);
    warn(false);
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          '/api/v1/dictionary?' + new URLSearchParams({ lang, q: q.trim(), page: String(page) }),
          { signal: c.signal },
        );
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!c.signal.aborted) set({ ...data, items: prioritize(data.items, q) });
      } catch {
        if (!c.signal.aborted) warn(true);
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [q, page, attempt, lang]);
  const term = simplify(q);
  const local =
    term && page === 0
      ? [
          ...cards.map((c) => ({ word: c[lang], vi: c.vi, id: c.id })),
          ...scripts[lang].map((c) => ({ word: c.example, vi: c.vi, id: c.id })),
        ]
          .filter((c) => simplify(c.word) === term || simplify(c.vi) === term)
          .filter((c, i, list) => list.findIndex((x) => x.word === c.word) === i)
      : [];
  return (
    <section className="wl-dictionary">
      <h2>Từ điển {courses[lang][0].toLowerCase()}</h2>
      <div className="wl-controls">
        <label>
          <Search size={19} />
          <input
            maxLength={100}
            aria-label="Tra từ điển"
            type="search"
            placeholder={
              lang === 'en' ? 'Tìm từ hoặc nghĩa tiếng Việt' : 'Tìm từ, phiên âm hoặc nghĩa tiếng Việt'
            }
            value={q}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {examples[lang].map((word) => (
          <button key={word} onClick={() => change(word)}>
            {word}
          </button>
        ))}
      </div>
      <div role="status">
        {error ? (
          <button onClick={() => retry(attempt + 1)}>Thử tải lại</button>
        ) : !result ? (
          'Đang tra từ…'
        ) : !result.items.length ? (
          local.length ? (
            'Khớp với bài học'
          ) : (
            'Chưa tìm thấy. Hãy thử từ ngắn hơn.'
          )
        ) : q ? (
          'Trang ' + (page + 1) + ' · Kết quả khớp hoặc bắt đầu bằng “' + q + '”'
        ) : (
          'Gợi ý tra cứu'
        )}
      </div>
      <div className="wl-defs">
        {local.map((c) => (
          <article key={'lesson-' + c.id}>
            <h3 lang={lang}>{c.word}</h3>
            <p>{c.vi}</p>
            <small>Trong bài học</small>
            <audio
              style={{ maxWidth: '100%' }}
              controls
              preload="none"
              src={'/voices/' + lang + '/' + c.id + '.mp3'}
            />
          </article>
        ))}
        {result?.items.map((e) => (
          <Definition key={e.id} entry={e} lang={lang} />
        ))}
      </div>
      {(page > 0 || result?.more) && (
        <div className="wl-controls">
          <button
            disabled={!page}
            onClick={() => {
              move(page - 1);
              window.scrollTo(0, 0);
            }}
          >
            Trang trước
          </button>
          <button
            disabled={!result?.more}
            onClick={() => {
              move(page + 1);
              window.scrollTo(0, 0);
            }}
          >
            Trang sau
          </button>
        </div>
      )}
    </section>
  );
}
