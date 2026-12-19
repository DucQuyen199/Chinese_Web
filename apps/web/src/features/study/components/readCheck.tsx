import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { claimAudio } from '../mandarin';
import { matchesAnswer, type StudyLanguage } from '../grading';

type Recognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
  onerror: (event: {error: string}) => void;
  onend: () => void;
};
type Constructor = new () => Recognizer;
const locales = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' };

export function ReadPassage({ text, lang }: { text: string; lang: StudyLanguage }) {
  const sentences = (typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text), part => part.segment.trim())
    : text.split(/(?<=[.!?。！？])\s*/u)).filter(sentence => /[\p{L}\p{N}]/u.test(sentence));
  const [index, choose] = useState(0);
  const [passed, mark] = useState<number[]>([]);
  if (sentences.length < 2) return <ReadCheck text={text} lang={lang} />;
  return <details className="read-passage">
    <summary>Luyện đọc từng câu · {passed.length}/{sentences.length}</summary>
    <div>
      {sentences.map((_, i) => <button type="button" key={i} aria-pressed={index === i}
        onClick={() => choose(i)}>{i + 1}{passed.includes(i) && ' ✓'}</button>)}
    </div>
    <strong lang={lang}>{sentences[index]}</strong>
    <ReadCheck key={index} text={sentences[index]} lang={lang}
      done={() => mark(old => old.includes(index) ? old : [...old, index])} />
  </details>;
}

export function ReadCheck({ text, lang, done, disabled }: { disabled?: boolean; text: string; lang: StudyLanguage; done?: () => void }) {
  const browser = window as Window & { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor };
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const [listening, listen] = useState(false);
  const [message, show] = useState('');
  const [correct, setCorrect] = useState<boolean>();
  const stop = useRef<() => void>();
  const cancel = useRef<() => void>();
  useEffect(() => {
    listen(false);
    show('');
    setCorrect(undefined);
    return () => cancel.current?.();
  }, [text, lang]);

  function start() {
    if (!Recognition) return;
    if (listening) { stop.current?.(); return; }
    setCorrect(undefined);
    let active = true;
    let timer: number;
    let release: (() => void) | undefined;
    let engine: Recognizer | undefined;
    const finish = (msg: string, abort = false) => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      release?.();
      if (abort) engine?.abort();
      listen(false);
      show(msg);
    };
    try {
      engine = new Recognition();
      engine.lang = locales[lang];
      engine.continuous = false;
      engine.interimResults = false;
      cancel.current = () => finish('', true);
      release = claimAudio(cancel.current);
      stop.current = () => {
        if (!active) return;
        clearTimeout(timer);
        timer = window.setTimeout(() => finish('Chưa nhận được kết quả. Hãy thử lại.', true), 7000);
        engine?.stop();
      };
      let transcript = '';
      engine.onresult = e => {
        if (!active) return;
        transcript = Array.from(e.results, r => r[0]?.transcript ?? '').join(' ').trim();
      };
      engine.onerror = e => finish(e.error === 'not-allowed' || e.error === 'audio-capture'
        ? 'Chưa truy cập được micrô. Kiểm tra quyền và thiết bị rồi thử lại.'
        : 'Không nhận diện được lời đọc. Kiểm tra kết nối và đọc lại nhé.');
      engine.onend = () => {
        if (!active) return;
        if (!transcript) return finish('Chưa nghe rõ. Hãy đọc lại.');
        const ok = matchesAnswer(transcript, text, lang, true);
        finish((ok ? 'Đúng nội dung! ' : 'Chưa khớp với mẫu. ') + 'Nhận diện được “' + transcript + '”.');
        setCorrect(ok);
        if (ok) done?.();
      };
      listen(true);
      show('Đang nghe… Hãy đọc mẫu rồi dừng một nhịp.');
      timer = window.setTimeout(() => stop.current?.(), 20000);
      engine.start();
    } catch {
      finish('Không mở được nhận dạng giọng nói. Hãy kiểm tra quyền micrô và thử lại.', true);
    }
  }
  return <div className="read-check">
    {Recognition ? <>
      <button type="button" disabled={disabled} onClick={start} aria-pressed={listening}>
        <Mic size={17} />{listening ? 'Dừng và chấm' : 'Đọc và kiểm tra'}
      </button>
      <small>So khớp lời đọc với mẫu. Trình duyệt có thể gửi âm thanh đến dịch vụ nhận dạng giọng nói.</small>
    </> : <p>Trình duyệt này chưa hỗ trợ chấm giọng nói. Thử mở bài bằng Chrome hoặc Safari.</p>}
    <p role="status" data-correct={correct}>{message}</p>
  </div>;
}
