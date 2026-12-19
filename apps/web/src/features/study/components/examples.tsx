import { Listen } from './Listen';
import type { Example } from '../materials';
import { useState } from 'react';

export function Examples({ rows, practice = false }: { rows: Example[]; practice?: boolean }) {
  const [showVi, toggleVi] = useState(true);
  const [reveal, setReveal] = useState(!practice);
  return (
    <div className="ex-talk">
      <div>
        <strong>{practice ? 'Thử trả lời' : 'Ví dụ hội thoại'}</strong>
        <button type="button" onClick={() => toggleVi(!showVi)} aria-pressed={showVi}>
          {showVi ? 'Ẩn nghĩa' : 'Hiện nghĩa'}
        </button>
      </div>
      {rows.map((row, i) =>
        !reveal && i === 1 ? (
          <button key="hint" className="ex-hint" onClick={() => setReveal(true)}>
            Xem cách trả lời
          </button>
        ) : (
          <div className="ex-line" key={row.z}>
            <span>{i === 0 ? 'A' : 'B'}</span>
            <div>
              <strong lang="zh-CN">{row.z}</strong> <Listen text={row.z} compact />
              <em>{row.p}</em>
              {showVi && <div>{row.v}</div>}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
