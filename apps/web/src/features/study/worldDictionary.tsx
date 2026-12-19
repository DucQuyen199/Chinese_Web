import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { courses, type Lang } from './worldProgress';
import { Listen } from './components/Listen';
import { useTerms, type Card } from './studyData';
import { useStudy, type AlphabetData } from './studyData';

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
      <Listen lang={lang} text={e.word} compact />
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
  const {data:alphabet} = useStudy<AlphabetData>(lang,'alphabet/1');
  const term = simplify(q);
  const entries = useTerms<Card>(lang,q,{limit:12},!!term && !page);
  const cards = entries.data?.items.map(i=>i.body) ?? [];
  const local =
    term && page === 0
      ? [
          ...cards.map((c) => ({ word: c[lang], vi: c.vi, id: c.id })),
          ...(alphabet?.letters ?? []).map((c) => ({ word: c.example, vi: c.vi, id: c.id })),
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
        {alphabet?.suggestions.map((word) => (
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
            <Listen lang={lang} text={c.word} />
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
