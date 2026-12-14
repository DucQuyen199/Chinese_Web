import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Headphones, Mic, PenLine, Volume2 } from 'lucide-react';
import { Pic } from '../components/study';
import { codes, courses, worldLessons } from '../worldProgress';
import { starts } from '../courseData';
import catalog from '../situationCatalog.json';
import './home.css';

const scenarios = catalog.reduce((sum, course) => sum + course.units.length, 0);
const total = starts[starts.length - 1] + worldLessons * (codes.length - 1) + scenarios * codes.length;
const skills = [
  [Headphones, 'Nghe', 'Nghe câu mẫu ở tốc độ thường hoặc chậm, rồi chọn nghĩa tiếng Việt.'],
  [Mic, 'Nói', 'Đọc theo từng lượt thoại, ghi âm và nghe lại để so sánh với giọng mẫu.'],
  [BookOpen, 'Đọc', 'Đọc lời của từng nhân vật và chọn nghĩa phù hợp với tình huống.'],
  [PenLine, 'Viết', 'Dựa vào lời dịch, viết lại câu bằng ngôn ngữ bạn học và kiểm tra đáp án.'],
] as const;

export function HomeIntro({ member }: { member: boolean }) {
  return (
    <section className="home-intro">
      <div>
        <small>HANLEARN · NGOẠI NGỮ CHO NGƯỜI VIỆT</small>
        <h1>Học ngoại ngữ qua<br /><em>chuyện hằng ngày</em></h1>
        <p>Gọi một ly trà, đổi vé tàu hay hẹn lại giờ họp. Với HanLearn, bạn có thể học theo trình độ
          hoặc chọn ngay tình huống mình cần, với lời giải thích bằng tiếng Việt.</p>
        <div className="home-actions">
          {member ? (
            <Link className="wl-primary" to="/dashboard">Tiếp tục học <ArrowRight size={17} /></Link>
          ) : (
            <a className="wl-primary" href="#languages">Chọn ngôn ngữ <ArrowRight size={17} /></a>
          )}
          <a href="#listen"><Volume2 size={18} /> Nghe thử</a>
        </div>
      </div>
      <img src="/panda.webp" alt="" width="840" height="560" />
    </section>
  );
}

export function HomeGuide({ member }: { member: boolean }) {
  const [lang, select] = useState<(typeof codes)[number]>('zh');
  const [pick, choose] = useState(0);
  const course = catalog[pick];
  return (
    <>
      <section className="home-practice" id="real-life">
        <small>GIAO TIẾP THỰC TẾ</small>
        <h2>Bạn muốn nói gì hôm nay?</h2>
        <p>Mỗi ngôn ngữ có {catalog.length} khóa giao tiếp với {scenarios} tình huống. Chọn chủ đề để xem các bài trong khóa.</p>
        <div className="home-explorer">
          <div className="home-topics" role="group" aria-label="Chủ đề giao tiếp">
            {catalog.map((item, i) => (
              <button key={item.slug} aria-pressed={pick === i} onClick={() => choose(i)}>
                <Pic id={item.icon} size={26} />{item.title}
              </button>
            ))}
          </div>
          <article>
            <div aria-live="polite">
              <h3>{course.title}</h3>
              <p>{course.goal}</p>
            </div>
            <div className="home-langs" role="group" aria-label="Ngôn ngữ của bài học">
              {codes.map(code => (
                <button key={code} aria-pressed={lang === code} onClick={() => select(code)}>{courses[code][0]}</button>
              ))}
            </div>
            {course.units.map((title, i) => (
              <Link key={title} to={'/chuyen-de/' + lang + '/' + course.slug + '/' + (i + 1)}>
                <small>0{i + 1}</small>{title}<ArrowRight size={17} />
              </Link>
            ))}
            {!member && <p>Đăng nhập để mở bài đã chọn và lưu tiến độ.</p>}
          </article>
        </div>
      </section>
      <section className="home-method">
        <h2>Một đoạn hội thoại, bốn kỹ năng</h2>
        <div>
          {skills.map(([Icon, title, detail]) => (
            <article key={title}>
              <Icon size={24} />
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="home-start">
        <div>
          <h2>{member ? 'Quay lại bài đang học' : 'Bắt đầu từ bài đầu tiên'}</h2>
          <p>{total} bài học trong {codes.length} ngôn ngữ. Theo dõi tiến độ và học tiếp trên các thiết bị bằng cùng một tài khoản.</p>
        </div>
        <Link className="wl-primary" to={member ? '/dashboard' : '/register'}>
          {member ? 'Mở góc học tập' : 'Tạo tài khoản'} <ArrowRight size={17} />
        </Link>
      </section>
    </>
  );
}
