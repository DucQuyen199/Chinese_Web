import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { codes, courses } from '../worldProgress';
import './greeting.css';

const greetings = {
  zh: ['你好！', 'Nǐ hǎo!', '欢迎回来！', 'Huānyíng huílái!'],
  ja: ['こんにちは！', 'Konnichiwa!', 'おかえりなさい！', 'Okaerinasai!'],
  en: ['Hello!', '/həˈləʊ/', 'Welcome back!', '/ˌwelkəm ˈbæk/'],
  ko: ['안녕하세요!', 'Annyeonghaseyo!', '다시 만나 반가워요!', 'Dasi manna bangawoyo!'],
};

export function Greeting({ mode, children }: {
  mode: 'home' | 'login' | 'register' | 'forgot';
  children?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [paused, pause] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lang = codes[index];
  const [name, native, href, accent, tint] = courses[lang];
  const home = mode === 'home';
  const returning = mode === 'login';
  const offset = returning ? 2 : 0;
  const Tag = home ? 'section' : 'aside';
  const Heading = home ? 'h1' : 'strong';
  const art = lang === 'zh' ? '/panda.webp' : '/course-media/' + lang + '-0.webp';

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % codes.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused]);

  function select(next: number) {
    pause(true);
    setIndex((next + codes.length) % codes.length);
  }

  return (
    <Tag className={home ? 'greeting home-intro' : 'greeting'} aria-label="Lời chào bốn ngôn ngữ"
      style={{ '--accent': accent, '--greeting-bg': lang === 'zh' ? '#fff0d8' : tint } as CSSProperties}
      onTouchStart={e => {
        const t = e.touches[0];
        touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={e => {
        const t = e.changedTouches[0];
        if (!touch.current) return;
        const dx = t.clientX - touch.current.x;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - touch.current.y)) select(index + (dx < 0 ? 1 : -1));
        touch.current = null;
      }}>
      <div className="greeting-copy">
        <div aria-live={paused ? 'polite' : 'off'} aria-atomic="true">
          <div key={lang} className="greeting-text">
            <small>{name} · <b lang={lang}>{native}</b></small>
            <Heading lang={lang}>{greetings[lang][offset]}</Heading>
            <div className="greeting-sound">{greetings[lang][offset + 1]}</div>
            <div className="greeting-meaning">{returning ? 'Chào mừng bạn trở lại!' : 'Xin chào!'}</div>
          </div>
        </div>
        {home && <Link className="greeting-link" to={href}>Khám phá {name.replace('Tiếng', 'tiếng')} <ChevronRight size={16} /></Link>}
        {children}
        <div className="greeting-controls" role="group" aria-label="Chọn lời chào">
          <button type="button" aria-label="Trước" onClick={() => select(index - 1)}><ChevronLeft size={18} /></button>
          {codes.map((code, i) => (
            <button key={code} type="button" className="greeting-dot" aria-label={courses[code][0]}
              aria-pressed={i === index} onClick={() => select(i)} />
          ))}
          <button type="button" aria-label="Tiếp theo" onClick={() => select(index + 1)}><ChevronRight size={18} /></button>
          <button type="button" aria-label={paused ? 'Tự chuyển lời chào' : 'Tạm dừng'} onClick={() => pause(!paused)}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </div>
      </div>
      <img key={art} src={art} width="840" height="560" alt="" />
    </Tag>
  );
}
