import { SituationList } from '../components/situationList';
import { CatalogLinks, HskCatalog } from '../components/catalogSections';
import { claimAudio, playVoice } from '../mandarin';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Volume2 } from 'lucide-react';
import { SiteHeader } from '../components/navigation';
import { StudyFooter, Pic, levelLabels } from '../components/study';
import { starts } from '../courseData';
import { useAuthStore } from '../stores/auth.store';
import { useEffect, useRef, useState } from 'react';

const samples = [
  ['爱', 'ài', 'Yêu', '2764', 0],
  ['茶', 'chá', 'Trà', '1f375', 9],
  ['电影', 'diàn yǐng', 'Phim', '1f3ac', 18],
  ['飞机', 'fēi jī', 'Máy bay', '2708', 28],
  ['爸爸', 'bà ba', 'Bố', '1f468', 2],
] as const;
export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  let last = '';
  try {
    last = localStorage.getItem('hanlearn-hsk-v1-' + (user?.id || 'guest') + '-last')?.replace(/^\/hoc\?/, '/learn?') || '';
  } catch {
    /* Storage may be unavailable. */
  }
  const resume = last.startsWith('/learn?');
  const [playing, setPlaying] = useState(-1);
  const [daily, setDaily] = useState(Math.floor(Date.now() / 86400000) % samples.length);
  const [attempt, setAttempt] = useState('');
  const cancel = useRef<() => void>();
  useEffect(() => () => cancel.current?.(), []);
  const player = useRef<HTMLAudioElement>(null);
  return (
    <div className="study-home">
      <SiteHeader />
      <main className="hsk-catalog">
        <section className="study-welcome">
          <div>
            <small>TIẾNG TRUNG • HSK 1–6</small>
            <h1>
              Học tiếng Trung
              <br />
              <em>mỗi ngày một chút</em>
            </h1>
            <p>
              {user
                ? 'Mỗi bài có 10 mục từ và 3 câu ví dụ. Nghe cách đọc, nói theo và tập viết từng nét.'
                : 'Đăng nhập để học 150 bài HSK và luyện đủ 4 kỹ năng.'}
            </p>
            <div>
              <Link className="study-btn" to={resume ? last : '/learn?level=1&lesson=1'}>
                {resume ? 'Tiếp tục học' : 'Bắt đầu bài 1'} <ArrowRight size={19} />
              </Link>
              <Link className="study-outline" to="#levels">
                Chọn trình độ
              </Link>
            </div>
          </div>
          <img
            src="/panda.webp"
            alt="Gấu trúc đeo tai nghe đọc sách giữa núi và rừng trúc"
            width="840"
            height="560"
          />
        </section>
        <CatalogLinks />
        <section id="levels">
          <h2>
            Chọn trình độ{' '}
            <Link to="/learn">
              Tất cả 150 bài <ChevronRight size={16} />
            </Link>
          </h2>
          <div className="hl-covers">
            {levelLabels.map((title, i) => (
              <Link to={'/learn?level=' + (i + 1)} key={title}>
                <img
                  src={'/course-media/level-' + (i + 1) + '.webp'}
                  width="800"
                  height="400"
                  alt=""
                  decoding="async"
                />
                <div>
                  <strong>HSK {i + 1}</strong>
                  <span>
                    {title} · {starts[i + 1] - starts[i]} bài
                  </span>
                </div>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
        </section>
        <SituationList lang="zh" />
        <HskCatalog />
        {user && <>
        <section>
          <h2>
            Chạm để nghe{' '}
            <Link to="/dictionary">
              Tra từ tiếng Trung <ChevronRight size={16} />
            </Link>
          </h2>
          <audio lang="zh-CN" ref={player} />
          <div className="study-samples">
            {samples.map(([z, p, v, id, n]) => (
              <button
                aria-label={'Nghe ' + z + ' ' + v}
                aria-pressed={playing === n}
                key={z}
                onClick={() => {
                  const a = player.current!;
                  let active = true;
                  function stop() {
                    active = false;
                    a.pause();
                    setPlaying(-1);
                  }
                  const release = claimAudio(stop);
                  cancel.current = () => {
                    stop();
                    release();
                  };
                  a.onended = cancel.current;
                  a.src = '/trial/w' + n + '.mp3';
                  setPlaying(n);
                  void a.play().catch(() => {
                    if (active)
                      cancel.current = playVoice(
                        z,
                        'zh',
                        1,
                        (state) => setPlaying(state === 'idle' || state === 'error' ? -1 : n),
                        p,
                      );
                  });
                }}
              >
                <Pic id={id} size={47} />
                <strong lang="zh">{z}</strong>
                <span>{p}</span>
                {v}
                <Volume2 size={16} />
              </button>
            ))}
          </div>
        </section>
        <section className="hn-challenge">
          <div>
            <small>ÔN NHANH · HSK 1</small>
            <h2>
              Chữ <b lang="zh">{samples[daily][0]}</b> nghĩa là gì?
            </h2>
            <p role="status">
              {!attempt
                ? 'Chọn một đáp án để kiểm tra trí nhớ.'
                : attempt === samples[daily][2]
                  ? 'Chính xác! ' + samples[daily][1] + ' · ' + attempt
                  : 'Chưa đúng, bạn thử lại nhé.'}
            </p>
          </div>
          <div>
            {samples.map((x) => (
              <button
                key={x[2]}
                disabled={attempt === samples[daily][2]}
                className={attempt === x[2] ? (attempt === samples[daily][2] ? 'good' : 'miss') : ''}
                onClick={() => setAttempt(x[2])}
              >
                {x[2]}
              </button>
            ))}
            {attempt === samples[daily][2] && (
              <button
                className="good"
                onClick={() => {
                  setAttempt('');
                  setDaily((daily + 1) % samples.length);
                }}
              >
                Câu tiếp →
              </button>
            )}
          </div>
        </section>
        </>}
        <section id="tools">
          <h2>
            Công cụ học tập{' '}
            <Link to="/courses">
              Thư viện khóa học <ChevronRight size={16} />
            </Link>
          </h2>
          <div className="study-tiles">
            {[
              ['Sổ tay', '/notebook', '1f4d4'],
              ['Ngữ pháp', '/grammar', '1f4d5'],
              ['Ôn flashcard', '/review', '1f4da'],
              ['Thống kê', '/statistics', '1f3c6'],
            ].map(([label, to, pic]) => (
              <Link key={to} to={to}>
                <Pic id={pic} size={32} />
                <div>
                  <strong>{label}</strong>
                  <span>{user ? 'Mở công cụ' : 'Cần đăng nhập'}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <StudyFooter />
    </div>
  );
}
