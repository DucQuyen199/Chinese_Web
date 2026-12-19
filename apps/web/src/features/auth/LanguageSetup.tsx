import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { languageBits, useLanguages } from '../study/accountProgress';
import { rememberLanguage } from '../study/courseScope';
import { useAuthStore } from '../../stores/auth.store';
import { codes, courses } from '../study/worldProgress';

import { useGreetings } from '../study/studyData';
export function LanguageSetup() {
  const {data:greetings} = useGreetings();
  const user = useAuthStore(s => s.user);
  const { save } = useLanguages();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<typeof codes>([]);
  return (
    <main className="hn-setup">
      <form onSubmit={event => {
        event.preventDefault();
        if (!user || !selected.length) return;
        rememberLanguage(user.id, selected[0]);
        save(selected.reduce((mask, code) => mask | languageBits[code], 0));
        navigate('/dashboard', { replace: true });
      }}>
        <strong>HanLearn</strong>
        <h1>Bạn muốn học ngôn ngữ nào?</h1>
        <p>Chọn một hoặc nhiều ngôn ngữ để hiện trong thanh bên. Bạn có thể thay đổi tại Góc học tập.</p>
        <div>
          {codes.map(code => {
            const [name, native] = courses[code];
            return (
              <label key={code}>
                <input type="checkbox" checked={selected.includes(code)}
                  onChange={e => setSelected(e.target.checked ? [...selected, code] : selected.filter(c => c !== code))} />
                <span lang={code}>{greetings?.[code][0] ?? native}</span>
                <b>{name}</b> · {native}
              </label>
            );
          })}
        </div>
        <button disabled={!selected.length}>Vào góc học tập</button>
      </form>
    </main>
  );
}
