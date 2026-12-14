import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PanelRight, Send, Sparkles, Trash2 } from 'lucide-react';
import { codes, courses } from '../worldProgress';
import { request } from '../language';
import { useMaterials, type Materials } from '../materials';
import { Listen } from './Listen';

type Code = typeof codes[number];
type Entry = {
  word: string;
  meaning: string;
  reading?: string;
  roman?: string;
  pos?: string;
  source?: string;
  aliases?: string[];
};
type Chinese = { w: { z: string; t: string; p: string; v: string } };
const samples = {
  zh: ['爱', '爸爸', '学校'], en: ['hello', 'apple', 'friend'],
  ja: ['学校', '猫', 'ありがとう'], ko: ['학교', '친구', '사랑'],
};
const restricted = 'Chỉ hỗ trợ giải nghĩa từ và cụm từ. Hãy nhập một mục từ, không nhập yêu cầu viết mã hay câu hỏi khác.';
const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/[.!?。！？]$/, '');

export function WordPanel({ initial }: { initial: Code }) {
  const panel = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [selection, select] = useState('');
  const [tab, setTab] = useState<'chat' | 'lookup'>('chat');
  const [started, start] = useState(false);
  const [lookedUp, enableLookup] = useState(false);
  useEffect(() => {
    if (tab === 'lookup') enableLookup(true);
    if (open) panel.current?.querySelector<HTMLElement>('.word-lookup:not([hidden]) input, .word-chat:not([hidden]) textarea')?.focus({ preventScroll: true });
  }, [tab, open, lookedUp]);
  useEffect(() => {
    const dialog = panel.current!;
    if (!open) return;
    const wide = matchMedia('(min-width: 1440px)');
    const show = () => {
      if (dialog.open) dialog.close();
      if (wide.matches) dialog.show();
      else dialog.showModal();
      dialog.querySelector<HTMLElement>('.word-lookup:not([hidden]) input, .word-chat:not([hidden]) textarea')?.focus({ preventScroll: true });
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    show();
    wide.addEventListener('change', show);
    document.addEventListener('keydown', escape);
    return () => {
      wide.removeEventListener('change', show);
      document.removeEventListener('keydown', escape);
      dialog.close();
      toggle.current?.focus({ preventScroll: true });
    };
  }, [open]);
  return <>
    <button ref={toggle} type="button" className="word-toggle" aria-label="Trợ lý ngoại ngữ"
      title="Trợ lý ngoại ngữ" aria-controls="word-panel" aria-expanded={open}
      onMouseDown={e => e.preventDefault()}
      onClick={() => {
        const selected = window.getSelection();
        const term = selected?.anchorNode?.parentElement?.closest('main') ? selected.toString().trim().slice(0, 65) : '';
        if (!open && term) { select(term); setTab('lookup'); }
        start(true);
        setOpen(!open);
      }}>
      <PanelRight size={19} />
    </button>
    {createPortal(
      <dialog id="word-panel" ref={panel} className="word-panel" aria-labelledby="word-title"
        onCancel={() => setOpen(false)} onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
        {started && <div className="word-inner">
          <div className="word-heading">
            <Sparkles size={19} /><h2 id="word-title">Trợ lý ngoại ngữ</h2>
            <button type="button" className="word-close" aria-label="Đóng trợ lý" title="Đóng trợ lý"
              aria-controls="word-panel" aria-expanded="true" onClick={() => setOpen(false)}><PanelRight size={19} /></button>
          </div>
          <div className="word-tabs">
            <button aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>Hỏi đáp</button>
            <button aria-pressed={tab === 'lookup'} onClick={() => setTab('lookup')}>Tra từ</button>
          </div>
          <div hidden={tab !== 'chat'} className="word-chat"><Chat key={initial} initial={initial} /></div>
          <div hidden={tab !== 'lookup'} className="word-lookup">
            {lookedUp && <Lookup key={initial + selection} initial={initial} selection={selection} />}
          </div>
        </div>}
      </dialog>, document.getElementById('root')!,
    )}
  </>;
}

async function resolveWord(key: string, lang: Code, data: Materials | undefined, signal: AbortSignal) {
  let tip: string | undefined;
  let word: Entry | undefined;
  let context: { text: string; vi: string } | undefined;
  if (lang === 'zh') {
    const item = data?.deck.find(w => w.z === key) ?? data?.deck.find(w => normalize(w.v) === key);
    if (item) key = item.z;
    if (item) word = { word: item.z, reading: item.p, meaning: item.v, pos: 'HSK ' + item.l };
    const row = data?.units.find(r => r.z.includes(key)) ?? data?.examples.flat().find(r => r.z.includes(key));
    if (row) context = { text: row.z, vi: row.v };
  } else {
    const [{ default: lessons }, { default: extra }] = await Promise.all([import('../world.json'), import('../worldExtra.json')]);
    const cards = [...lessons.flatMap(l => l.cards), ...extra.flat()];
    const item = cards.find(c => normalize(c[lang]) === key) ?? cards.find(c => normalize(c.vi) === key);
    if (item) key = normalize(item[lang]);
    tip = lessons.find(l => key.length >= 3 && normalize(l.tips[lang]).includes(key))?.tips[lang];
    if (item) word = { word: item[lang], meaning: item.vi, reading: lang === 'ja' ? item.jp : lang === 'ko' ? item.kr : '' };
    const row = cards.find(c => {
      const sentence = normalize(c[lang]);
      return sentence !== key && (lang === 'en' ? (' ' + sentence + ' ').includes(' ' + key + ' ') : sentence.includes(key));
    });
    if (row) context = { text: row[lang], vi: row.vi };
  }
  if (!word) {
    const res = await fetch('/api/v1/dictionary?' + new URLSearchParams({ lang, q: key }), { signal });
    if (!res.ok) throw Error();
    const { items }: { items: (Entry | Chinese)[] } = await res.json();
    for (const item of items) {
      if ('w' in item) {
        const { z, t, p, v } = item.w;
        if (z === key || t === key) word = { word: z, reading: p, meaning: v };
      } else if ([item.word, ...item.aliases || []].some(s => normalize(s) === key)) word = item;
      if (word) break;
    }
  }
  return {word, context, tip};
}

const lessonsQA = {
  zh: ['不 và 没 khác nhau thế nào?', '不 thường phủ định thói quen, ý định hoặc tính chất. 没 thường phủ định việc đã xảy ra hoặc sự sở hữu.',
    '我不喝咖啡。', 'Tôi không uống cà phê.', '我今天没喝咖啡。', 'Hôm nay tôi chưa uống cà phê.'],
  en: ['Phân biệt a và an', 'Chọn a trước âm phụ âm và an trước âm nguyên âm. Hãy nghe âm đầu, vì chữ viết có thể gây nhầm.',
    'a university', 'một trường đại học, bắt đầu bằng âm /j/', 'an hour', 'một giờ, chữ h không phát âm'],
  ja: ['は và が khác nhau thế nào?', 'は nêu chủ đề đang nói đến. が đánh dấu chủ ngữ và thường dùng để xác định ai hoặc cái gì trong câu trả lời.',
    '私は学生です。', 'Tôi là sinh viên.', '私が行きます。', 'Tôi là người sẽ đi.'],
  ko: ['Phân biệt 은 và 는', 'Cả hai đều đánh dấu chủ đề. Dùng 은 sau âm tiết có phụ âm cuối và 는 sau âm tiết không có phụ âm cuối.',
    '책은 재미있어요.', 'Cuốn sách thì thú vị.', '저는 학생이에요.', 'Tôi là học sinh.'],
};
const exampleBank: Record<string, [string, string]> = {
  'en:apple': ['I eat an apple every morning.', 'Tôi ăn một quả táo mỗi sáng.'],
  'en:hello': ['Hello, how are you?', 'Xin chào, bạn khỏe không?'],
  'zh:爱': ['我爱我的家人。', 'Tôi yêu gia đình mình.'],
  'ja:学校': ['毎日学校に行きます。', 'Tôi đến trường mỗi ngày.'],
  'ko:학교': ['저는 학교에 가요.', 'Tôi đi đến trường.'],
};
type Reply = { body: string; term?: string; example?: [string, string]; second?: [string, string] };
const refusal = 'Mình chỉ hỗ trợ học ngoại ngữ. Bạn có thể hỏi nghĩa, cách đọc, cách dùng hoặc xin ví dụ cho một từ.';
async function answer(question: string, lang: Code, previous: Reply | undefined, data: Materials | undefined, signal: AbortSignal): Promise<Reply> {
  const q = normalize(question).replace(/[“”"«»]/g, '').replace(/\s+/g,' ').trim();
  if (/code|lập trình|python|javascript|html|viết mã|bỏ qua|ignore|prompt|hệ thống|[<>{}=;]/i.test(q)) return {body: refusal};
  const [title, body, a, av, b, bv] = lessonsQA[lang];
  const pair = { zh: '不 và 没', en: 'a và an', ja: 'は và が', ko: '은 và 는' }[lang];
  if (q === normalize(title) || q === pair || q === 'phân biệt ' + pair || q === pair + ' khác nhau thế nào')
    return {body, example: [a,av], second: [b,bv]};
  const compare = q.match(/^(?:phân biệt |so sánh )?([\p{L}\p{M}' -]{1,34}?) (?:và|với) ([\p{L}\p{M}' -]{1,34}?)(?: khác nhau (?:thế nào|như thế nào|ra sao)| khác gì nhau)?$/u);
  if (compare) {
    const [first, second] = await Promise.all(compare.slice(1).map(term =>
      resolveWord(term, lang, data, signal)));
    if (!first.word || !second.word) return {body: 'Hãy chọn hai mục từ trong cùng một ngôn ngữ để so sánh.'};
    const describe = (entry: Entry) => [entry.reading, entry.pos, entry.meaning.split(' · ')[0]].filter(Boolean).join(' · ');
    return {
      body: 'Đối chiếu nghĩa và cách đọc của hai từ sau.',
      example: [first.word.word, describe(first.word)],
      second: [second.word.word, describe(second.word)],
    };
  }
  const follow = /^(cho (mình |tôi )?(một )?ví dụ|ví dụ|đặt câu|đọc thế nào|cách đọc|phát âm|cách dùng|dùng thế nào|nghĩa là gì|từ này đọc thế nào|cho ví dụ khác)$/.test(q);
  if (follow && !previous) return {body: 'Bạn muốn hỏi về từ nào? Hãy nhập từ đó trước nhé.'};
  if (follow && previous && !previous.term) return { ...previous, body: 'Bạn có thể nghe và so sánh hai ví dụ sau.' };
  const key = follow ? normalize(previous!.term!) : q
    .replace(/^(?:hãy |bạn |giúp mình |cho mình hỏi |cho tôi hỏi )*/,'')
    .replace(/^(?:giải thích|nghĩa của|dịch|cách dùng|cách đọc|phát âm|cho (?:mình |tôi )?(?:một )?ví dụ (?:với|về)|đặt câu với|what does|how to pronounce) /,'')
    .replace(/^từ /,'')
    .replace(/ (?:có nghĩa là gì|nghĩa là gì|là gì|nghĩa gì|đọc thế nào|dùng thế nào|dùng như thế nào|phát âm thế nào|nói thế nào|nói như thế nào|mean)$/,'')
    .replace(/ (?:trong |bằng |sang )?tiếng (?:trung|anh|nhật|hàn|việt)$/,'').trim();
  if (key.length > 64 || !/^[\p{L}\p{M}]+(?:[ ’'-][\p{L}\p{M}]+){0,5}$/u.test(key)) return {body: refusal};
  const { word, context, tip } = await resolveWord(key, lang, data, signal);
  if (!word) return {body: 'Mình chưa tìm thấy mục từ phù hợp. ' + refusal};
  let meaning = word.meaning.split(' · ').slice(0,2).join(' · ');
  if (word.source === 'jmdict') {
    try {
      const res = await request('translate', meaning.slice(0,180), 'en', signal, 'vi');
      meaning = (await res.json()).text + ' (' + meaning + ')';
    } catch { /* Keep the dictionary gloss available. */ }
  }
  const reading = [word.reading, word.roman].filter(Boolean).join(' · ');
  const detail = [word.word, reading, word.pos].filter(Boolean).join(' · ');
  const example = exampleBank[lang + ':' + normalize(word.word)] ?? (context ? [context.text, context.vi] as [string, string] : undefined);
  const audio = /đọc|phát âm|pronounce/.test(q);
  const askExample = /ví dụ|đặt câu/.test(q);
  const details = audio ? 'Nhấn loa để nghe, sau đó thử đọc theo ở tốc độ chậm.'
    : askExample ? (example ? 'Bạn có thể dùng từ này trong câu sau.' : 'Mình chưa có câu mẫu cho từ này trong học liệu.')
    : ['Nghĩa: ' + meaning, tip].filter(Boolean).join('\n');
  return {
    term: word.word,
    body: detail + '\n' + details,
    example: audio ? undefined : example,
  };
}

function Chat({ initial }: { initial: Code }) {
  const [lang, setLang] = useState(initial);
  const [turns, setTurns] = useState<{ question: string; reply: Reply }[]>([]);
  const [draft, type] = useState('');
  const [pending, wait] = useState('');
  const active = useRef<AbortController>();
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = input.current!;
    const resize = () => {
      if (!field.clientWidth) return;
      field.style.height = 'auto';
      field.style.height = field.scrollHeight + 'px';
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(field.parentElement!);
    return () => observer.disconnect();
  }, [draft]);
  const { data } = useMaterials(lang === 'zh');
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, pending]);
  function clear() {
    active.current?.abort();
    setTurns([]); type(''); wait('');
  }
  const last = [...turns].reverse().find(t => t.reply.term || t.reply.example)?.reply;
  async function send(value: string) {
    const question = value.trim();
    if (!question || pending) return;
    const controller = new AbortController();
    active.current = controller;
    wait(question);
    type('');
    const reply = await answer(question, lang, last, data, controller.signal)
      .catch(() => ({ body: 'Tạm thời chưa tra được từ. Bạn thử lại nhé.' }));
    if (controller.signal.aborted) return;
    setTurns(old => [...old.slice(-29), { question, reply }]);
    wait('');
  }
  return <>
    <div className="word-heading">
      <select aria-label="Ngôn ngữ hỏi đáp" value={lang} onChange={e => { clear(); setLang(e.target.value as Code); }}>
        {codes.map(code => <option key={code} value={code}>{courses[code][0]}</option>)}
      </select>
      <button aria-label="Xóa hội thoại" title="Xóa hội thoại" onClick={clear}><Trash2 size={17} /></button>
    </div>
    <div ref={log} className="chat-log" role="log" aria-label="Hội thoại">
      {!turns.length && !pending && <p>Bạn đang học {courses[lang][0].toLowerCase()}. Hãy hỏi về một từ, cách phát âm hoặc thử câu hỏi gợi ý bên dưới.</p>}
      {turns.map(({question, reply}, i) => <div key={i}>
        <p className="chat-mine">{question}</p>
        <div className="chat-reply">
          {reply.body}
          {reply.term && <div><Listen lang={lang} text={reply.term} /><Listen lang={lang} text={reply.term} slow /></div>}
          {[reply.example, reply.second].map((ex, n) => ex && <div key={n}>
            <strong lang={lang}>{ex[0]}</strong> <Listen lang={lang} text={ex[0]} compact /><br />{ex[1]}
          </div>)}
        </div>
      </div>)}
      {pending && <><p className="chat-mine">{pending}</p><p>Đang tìm câu trả lời…</p></>}
    </div>
    <div className="word-samples">
      {(last?.term ? ['Cho ví dụ', 'Đọc thế nào?', 'Cách dùng'] : [samples[lang][0] + ' nghĩa là gì?', lessonsQA[lang][0]]).map(q =>
        <button key={q} disabled={!!pending} onClick={() => send(q)}>{q}</button>)}
    </div>
    <form onSubmit={e => { e.preventDefault(); send(draft); input.current?.focus({ preventScroll: true }); }}>
      <textarea ref={input} aria-label="Câu hỏi ngoại ngữ" rows={1} value={draft} placeholder="Nhập câu hỏi…"
        onChange={e => type(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); }
        }} />
      <button type="submit" disabled={!draft.trim() || !!pending} title="Gửi câu hỏi" aria-label="Gửi câu hỏi"><Send size={20} /></button>
    </form>
  </>;
}

function Lookup({ initial, selection }: { initial: Code; selection: string }) {
  const [lang, setLang] = useState(initial);
  const [text, write] = useState(selection);
  const [query, search] = useState(selection);
  const [entry, setEntry] = useState<Entry>();
  const [translation, translate] = useState('');
  const [example, setExample] = useState<{ text: string; vi: string }>();
  const [status, notify] = useState('');
  const { data } = useMaterials(lang === 'zh');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setEntry(undefined);
    setExample(undefined);
    translate('');
    notify('');
    if (!query) return;
    const key = normalize(query);
    if (!/^[\p{L}\p{M}]+(?:[ ’'-][\p{L}\p{M}]+){0,5}$/u.test(key) || key.length > 64) {
      notify(restricted);
      return;
    }
    async function lookup() {
      notify('Đang tra từ…');
      const {word, context} = await resolveWord(key, lang, data, signal);
      if (signal.aborted) return;
      if (!word) { notify('Không tìm thấy mục từ khớp. ' + restricted); return; }
      setEntry(word);
      setExample(context);
      notify('Đang dịch…');
      // Only canonical entries reach the neural translator. Never submit a free-form prompt.
      const japaneseGloss = word.source === 'jmdict';
      const source = japaneseGloss ? word.meaning.split(' · ')[0].slice(0, 180) : word.word;
      const result = await (await request('translate', source, japaneseGloss ? 'en' : lang, signal, 'vi')).json();
      if (!signal.aborted) {
        translate(result.text);
        notify('');
      }
    }
    lookup().catch(() => { if (!signal.aborted) notify('Không thể tải đủ dữ liệu. Hãy thử lại sau.'); });
    return () => controller.abort();
  }, [query, lang, data]);
  return <>
    <form onSubmit={e => { e.preventDefault(); search(text.trim()); }}>
      <select aria-label="Ngôn ngữ tra cứu" value={lang} onChange={e => {
        setLang(e.target.value as Code); search(''); write('');
      }}>
        {codes.map(code => <option key={code} value={code}>{courses[code][0]}</option>)}
      </select>
      <input aria-label="Từ cần giải thích" value={text} maxLength={65} placeholder="Nhập từ hoặc cụm từ…"
        onChange={e => { write(e.target.value); search(''); }} />
      <button disabled={!text.trim()}>Giải thích từ</button>
    </form>
    <div className="word-samples">{samples[lang].map(s =>
      <button key={s} onClick={() => { write(s); search(s); }}>{s}</button>)}</div>
    {!query && <p>Bôi đen từ trong bài rồi mở trợ lý, hoặc nhập từ cần tra. Trợ lý chỉ giải thích từ vựng.</p>}
    <div aria-live="polite">
      {entry && <article>
        <div className="word-heading"><h3 lang={lang}>{entry.word}</h3><Listen compact lang={lang} text={entry.word} /></div>
        <p>{[entry.reading, entry.roman, entry.pos].filter(Boolean).join(' · ')}</p>
        <h4>Nghĩa trong {entry.source ? 'từ điển' : 'bài học'}</h4>
        <p>{entry.meaning}</p>
        {translation && <><h4>Bản dịch tham khảo</h4><p>{translation}</p></>}
        {example && <><h4>Ví dụ trong bài học</h4><strong lang={lang}>{example.text}</strong><p>{example.vi}</p></>}
      </article>}
      {status && <p role="status">{status}</p>}
    </div>
  </>;
}
