import { useState } from 'react';
import { ChevronLeft, ChevronRight, MessagesSquare } from 'lucide-react';
import { Listen } from './Listen';
import type { Code } from '../courseScope';
import './lessonTools.css';

import { Pic, icons, labels } from '../../../components/study';

export function SkillTabs({ active, counts, total, onSelect }: {
  active: number; counts: number[]; total: number; onSelect: (n:number) => void;
}) {
  return (
    <div className="hl-row hl-modes lesson-skills" role="group" aria-label="Kỹ năng">
      {labels.map((label,n) => (
        <button type="button" key={label} aria-pressed={active===n} onClick={() => onSelect(n)}>
          <Pic id={icons[n] ?? '1f4dd'} size={22} />
          {label} {n>0 && <span>{counts[n] ?? 0}/{total}</span>}
        </button>
      ))}
    </div>
  );
}

export function LessonPicker({ index, start, end, titles, change, offset = 0 }: {
  index: number; start: number; end: number; titles: string[]; change: (index: number) => void; offset?: number;
}) {
  return (
    <div className="lesson-switch" role="group" aria-label="Chuyển bài trong khóa">
      <button type="button" aria-label="Bài trước" disabled={index <= start} onClick={() => change(index - 1)}>
        <ChevronLeft size={18} />
      </button>
      <select aria-label="Chọn bài học" value={index} onChange={e => change(Number(e.target.value))}>
        {titles.slice(start, end).map((title, j) => (
          <option value={start + j} key={start + j}>Bài {start + j + 1 - offset} · {title}</option>
        ))}
      </select>
      <button type="button" aria-label="Bài sau" disabled={index >= end - 1} onClick={() => change(index + 1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

export function LessonExchange({ lang, lines, vi, title }: {
  lang: Code; lines: string[]; vi: string[]; title: string;
}) {
  const [translated, show] = useState(true);
  return (
    <div className="lesson-exchange">
      <div className="exchange-head">
        <strong><MessagesSquare size={19} /> Hội thoại thực hành · {title}</strong>
        <button type="button" onClick={() => show(!translated)}>{translated ? 'Ẩn nghĩa' : 'Hiện nghĩa'}</button>
      </div>
      <div className="exchange-lines">
        {lines.map((text, i) => (
          <div key={i}>
            <b>{i ? 'B' : 'A'}</b>
            <div>
              <strong lang={lang}>{text}</strong>
              {translated && <span>{vi[i]}</span>}
            </div>
            <Listen lang={lang} text={text} compact />
          </div>
        ))}
      </div>
      <small>Nghe từng lượt, sau đó ẩn nghĩa và thử đóng vai B.</small>
    </div>
  );
}
