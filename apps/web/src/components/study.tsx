import { Link } from 'react-router-dom';
import { ArrowUp, BookOpenText } from 'lucide-react';
import './study.css';

export const paths = ['words', 'listening', 'speaking', 'reading', 'writing'];
export const icons = ['1f4da', '1f3a7', '1f399', '1f4d6', '270d'];
export const levelLabels = ['Nhập môn', 'Giao tiếp', 'Đời sống', 'Đọc hiểu'];
export const scenes = ['1f35c', '1f3ca', '1f4dd', '1f30d'];
export const labels = ['Từ vựng', 'Nghe', 'Nói', 'Đọc', 'Viết'];
export function Pic({ id, size = 36 }: { id?: string; size?: number }) {
  return id ? (
    <img
      alt=""
      className="study-pic"
      loading="lazy"
      decoding="async"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      src={'/pics/' + id + '.svg'}
    />
  ) : null;
}
export function StudyFooter() {
  return (
    <footer className="study-footer">
      <div className="sf-columns">
        <section>
          <Link className="sf-brand" to="/">
            <BookOpenText /> HanLearn
          </Link>
          <p>Học tiếng Trung bằng tiếng Việt, từ những chữ đầu tiên đến hội thoại hằng ngày.</p>
          <p>
            HSK 2.0 · 1.200 mục từ
            <br />
            120 bài học · 4 bài tổng hợp
          </p>
        </section>
        <section>
          <strong>Lộ trình</strong>
          {levelLabels.map((x, i) => (
            <Link key={x} to={'/hoc?level=' + (i + 1)}>
              HSK {i + 1} · {x}
            </Link>
          ))}
        </section>
        <section>
          <strong>Luyện tập</strong>
          {labels.map((s, i) => (
            <Link key={s} to={'/hoc?mode=' + paths[i]}>
              {s}
            </Link>
          ))}
        </section>
        <section>
          <strong>Hướng dẫn</strong>
          <details>
            <summary>Nên bắt đầu ở đâu?</summary>
            <p>
              Chọn HSK 1 nếu mới học. Mỗi bài có 10 mục từ, một câu mẫu, phần giải thích và hai câu hội thoại. Chọn bài tổng hợp để tự
              kiểm tra.
            </p>
          </details>
          <details>
            <summary>Ghi âm và tập viết</summary>
            <p>
              Cho phép dùng micrô để ghi và nghe lại trên thiết bị. Với phần viết, chọn Xem thứ tự nét, sau đó Viết
              lại để luyện bằng tay hoặc chuột.
            </p>
          </details>
          <details>
            <summary>Tiến độ và quyền riêng tư</summary>
            <p>
              Tiến độ HSK lưu trên trình duyệt đang dùng. Xóa dữ liệu trang sẽ xóa tiến độ. Bản ghi âm tự luyện
              không gửi lên máy chủ.
            </p>
          </details>
          <details>
            <summary>Nguồn học liệu</summary>
            <a href="/hsk-license.txt">Từ vựng · Clement Venard</a>
            <a href="/strokes/ARPHICPL.TXT">Nét chữ · Hanzi Writer Data</a>
            <a href="https://github.com/twitter/twemoji">Twemoji · Twitter và cộng tác viên</a>
            <a href="/pics/license.txt">Giấy phép CC BY 4.0</a>
            <p>Âm thanh tổng hợp tiếng Trung.</p>
          </details>
        </section>
      </div>
      <div className="sf-bottom">
        <span>© {new Date().getFullYear()} HanLearn</span>
        <button onClick={() => window.scrollTo(0, 0)}>
          Về đầu trang <ArrowUp size={15} />
        </button>
      </div>
    </footer>
  );
}
