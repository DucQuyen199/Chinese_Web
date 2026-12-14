import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { type Lang, labels } from '../language';
import { playVoice } from '../mandarin';
export function Listen({
  text,
  lang = 'zh',
  slow = false,
  compact = false,
  pinyin,
  onPlay,
}: {
  text: string;
  lang?: Lang;
  slow?: boolean;
  compact?: boolean;
  pinyin?: string;
  onPlay?: () => void;
}) {
  const [state, set] = useState<'idle' | 'waiting' | 'playing' | 'error'>('idle');
  const cancel = useRef<() => void>();
  useEffect(() => () => cancel.current?.(), [text, lang, pinyin]);
  function play() {
    if (cancel.current) {
      cancel.current();
      return;
    }
    cancel.current = playVoice(
      text,
      lang,
      slow ? 0.75 : 1,
      (status) => {
        if (status === 'playing') onPlay?.();
        if (status === 'idle' || status === 'error') cancel.current = undefined;
        set(status);
      },
      pinyin,
    );
  }
  const busy = state === 'waiting' || state === 'playing';
  const title =
    state === 'waiting'
      ? 'Đang tải…'
      : state === 'playing'
        ? 'Dừng'
        : state === 'error'
          ? 'Thử nghe lại'
          : slow
            ? 'Nghe chậm'
            : 'Nghe';
  return (
    <button
      className="tr-listen"
      disabled={!text.trim()}
      type="button"
      aria-label={title + ' ' + labels[lang]}
      title={lang === 'zh' ? title + ' · Tiếng Trung phổ thông (普通话)' : title}
      onClick={play}
    >
      {busy ? <Square size={16} /> : <Volume2 size={18} />}
      {(!compact || state === 'error') && title}
    </button>
  );
}
