import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Copy, X, Languages } from 'lucide-react';
import './translate.css';

import { type Lang, labels, wordCount, chunks, request } from './language';
import { Listen } from '../study/components/Listen';
export function Translator({ initial, course = 'zh' }: { initial: string; course?: Exclude<Lang, 'vi'> }) {
  const [text, write] = useState(initial);
  const [manual, choose] = useState<Lang>();
  const sourceScript = {
    zh: /\p{Script=Han}/u,
    ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
    ko: /\p{Script=Hangul}/u,
    en: /^[\x00-\x7F’“”–—…]+$/u,
  };
  const lang = manual ?? (!text.trim() || sourceScript[course].test(text) ? course : 'vi');
  const target = lang === 'vi' ? course : 'vi';
  const [result, show] = useState<{ text: string; pinyin: string }>();
  const [error, warn] = useState('');
  const [busy, wait] = useState(false);
  const [copied, copy] = useState('');
  const current = useRef<AbortController>();
  const count = wordCount(text);
  const valid = count > 0 && count <= 1000;
  const [composing, compose] = useState(false);
  const [progress, update] = useState('');
  const timer = useRef<number>();
  function change(value: string) {
    clearTimeout(timer.current);
    current.current?.abort();
    wait(false);
    write(value);
    show(undefined);
    warn('');
    copy('');
    update('');
  }
  const translate = useCallback(async () => {
    clearTimeout(timer.current);
    if (!valid || composing) return;
    current.current?.abort();
    const c = new AbortController();
    current.current = c;
    wait(true);
    warn('');
    copy('');
    show(undefined);
    const parts = chunks(text, lang);
    const seen = new Map<string, { text: string; pinyin: string }>();
    let output = '',
      pinyin = '';
    let timeout: number | undefined;
    try {
      for (const [i, part] of parts.entries()) {
        if (c.signal.aborted) return;
        update(parts.length > 1 ? 'Đang dịch phần ' + (i + 1) + '/' + parts.length + '…' : 'Đang dịch…');
        let data = seen.get(part.text);
        if (!data) {
          timeout = window.setTimeout(() => {
            c.abort();
            warn('Dịch quá lâu. Nhấn Dịch để thử lại.');
            wait(false);
          }, 30000);
          const response = await request('translate', part.text, lang, c.signal, target);
          const item: { text: string; pinyin: string } = await response.json();
          clearTimeout(timeout);
          if (c.signal.aborted) return;
          data = item;
          seen.set(part.text, item);
        }
        output +=
          (part.separator === ' ' && (target === 'zh' || target === 'ja') ? '' : part.separator) + data.text;
        pinyin += part.separator + data.pinyin;
        show({ text: output, pinyin });
        if (i + 1 < parts.length && !seen.has(parts[i + 1].text)) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }
    } catch (e) {
      if (!c.signal.aborted) warn(e instanceof Error ? e.message : 'Không thể dịch. Hãy thử lại.');
    } finally {
      clearTimeout(timeout);
      if (!c.signal.aborted) {
        wait(false);
        update('');
      }
    }
  }, [text, lang, target, valid, composing]);
  useEffect(() => {
    if (valid && !composing) timer.current = window.setTimeout(translate, 750);
    return () => {
      clearTimeout(timer.current);
      current.current?.abort();
    };
  }, [translate, valid, composing]);
  return (
    <section className="tr-box" aria-label="Dịch câu">
      <div className="tr-direction">
        <b>{labels[lang]}</b>
        <button
          aria-label="Đổi chiều dịch"
          disabled={busy && !!result}
          onClick={() => {
            choose(target);
            change(result?.text ?? text);
          }}
        >
          <ArrowLeftRight size={19} />
        </button>
        <b>{labels[target]}</b>
      </div>
      <div className="tr-panels">
        <div className="tr-panel">
          <div className="tr-row">
            <span>{manual ? labels[lang] : 'Tự nhận diện · ' + labels[lang]}</span>
            {text && (
              <button
                aria-label="Xóa nội dung"
                onClick={() => {
                  change('');
                  choose(undefined);
                }}
              >
                <X size={17} />
              </button>
            )}
          </div>
          <textarea
            aria-label="Văn bản cần dịch"
            value={text}
            placeholder={'Nhập từ hoặc câu bằng ' + labels[course].toLowerCase() + ' hoặc tiếng Việt…'}
            onCompositionStart={() => {
              clearTimeout(timer.current);
              compose(true);
              wait(false);
            }}
            onCompositionEnd={() => compose(false)}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void translate();
              }
            }}
          />
          {lang === 'zh' && result && <p className="tr-pinyin">{result.pinyin}</p>}
          <div className="tr-actions">
            <Listen text={text} lang={lang} />
            <Listen text={text} lang={lang} slow />
            <span>{count.toLocaleString('vi-VN')}/1.000 từ</span>
          </div>
        </div>
        <div className="tr-panel tr-output">
          <div className="tr-row">{labels[target]}</div>
          <div className="tr-value" aria-live="polite" lang={target}>
            {result?.text || (busy ? 'Đang dịch…' : 'Bản dịch')}
          </div>
          {target === 'zh' && result && <p className="tr-pinyin">{result.pinyin}</p>}
          <div className="tr-actions">
            <Listen text={busy ? '' : result?.text || ''} lang={target} />
            <Listen text={busy ? '' : result?.text || ''} lang={target} slow />
            <button
              aria-label="Sao chép bản dịch"
              disabled={!result || busy}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result!.text);
                  copy('Đã sao chép');
                } catch {
                  copy('Hãy chọn bản dịch để sao chép.');
                }
              }}
            >
              <Copy size={17} />
            </button>
          </div>
        </div>
      </div>
      <div className="tr-footer">
        <span role="status">
          {count > 1000
            ? 'Tối đa 1.000 từ. Hãy rút ngắn nội dung để dịch.'
            : error || copied || (busy ? progress : 'Tự dịch khi ngừng gõ · Enter để dịch ngay')}
        </span>
        <button className="ex-cycle" disabled={!valid || busy || composing} onClick={translate}>
          <Languages size={18} />
          Dịch
        </button>
      </div>
    </section>
  );
}
