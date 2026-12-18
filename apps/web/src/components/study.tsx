import { Link } from 'react-router-dom';
import { ArrowUp, BookOpenText, Mail, MessageCircle } from 'lucide-react';
import './study.css';

export const paths = ['words', 'listening', 'speaking', 'reading', 'writing'];
export const icons = ['1f4da', '1f3a7', '1f399', '1f4d6', '270d'];
export const levelLabels = ['Nhập môn', 'Giao tiếp', 'Đời sống', 'Đọc hiểu', 'Chuyên sâu', 'Học thuật'];
export const scenes = ['1f35c', '1f3ca', '1f4dd', '1f30d', '1f4bc', '1f393'];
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
const contact = { zalo: '0332029410', email: 'quyen.nd19@outllook.com' };
export function StudyFooter({ status }: { status?: string }) {
  return (
    <footer className="study-footer">
      <div className="sf-columns">
        <section>
          <Link className="sf-brand" to="/">
            <BookOpenText size={24} /> HanLearn
          </Link>
          <p>
            Học tiếng Trung, Nhật, Anh và Hàn bằng tiếng Việt. Nghe phát âm, luyện hội thoại và ôn lại từng
            bài theo nhịp của bạn.
          </p>
          <strong>Liên hệ và góp ý</strong>
          <address>
            <a href={'https://zalo.me/' + contact.zalo} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} aria-hidden="true" />
              <span>Zalo · {contact.zalo}</span>
            </a>
            <a href={'mailto:' + contact.email}>
              <Mail size={18} aria-hidden="true" />
              <span>{contact.email}</span>
            </a>
          </address>
        </section>
        <section>
          <strong>Khóa học</strong>
          <Link to="/chinese">Tiếng Trung</Link>
          <Link to="/japanese">Tiếng Nhật</Link>
          <Link to="/english">Tiếng Anh</Link>
          <Link to="/korean">Tiếng Hàn</Link>
          <details>
            <summary>Lộ trình HSK</summary>
            {levelLabels.map((x, i) => (
              <Link key={x} to={'/learn?level=' + (i + 1)}>
                HSK {i + 1} · {x}
              </Link>
            ))}
          </details>
          <details>
            <summary>Luyện tập HSK</summary>
            {labels.map((x, i) => (
              <Link key={x} to={'/learn?mode=' + paths[i]}>
                {x}
              </Link>
            ))}
          </details>
        </section>
        <section>
          <strong>Tra cứu và dịch</strong>
          <Link to="/dictionary">Từ điển tiếng Trung</Link>
          <Link to="/japanese/dictionary">Từ điển tiếng Nhật</Link>
          <Link to="/english/dictionary">Từ điển tiếng Anh</Link>
          <Link to="/korean/dictionary">Từ điển tiếng Hàn</Link>
          <Link to="/dictionary?mode=translate">Dịch Trung ↔ Việt</Link>
        </section>
        <section>
          <strong>Hướng dẫn và hỗ trợ</strong>
          <details>
            <summary>Nên bắt đầu ở đâu?</summary>
            <p>
              Chọn ngôn ngữ ở trang chủ. Với tiếng Trung, hãy bắt đầu từ HSK 1. Với tiếng Nhật, Anh hoặc Hàn,
              mở Bảng chữ để nghe từng âm rồi học bài Chào hỏi.
            </p>
          </details>
          <details>
            <summary>Ghi âm và luyện nói</summary>
            <p>
              Chọn Nói, nghe câu mẫu rồi cho phép dùng micrô để ghi âm. Bạn có thể nghe lại để so sánh cách
              phát âm. Bản ghi luyện nói chỉ được giữ trên thiết bị trong lúc luyện câu đó.
            </p>
          </details>
          <details>
            <summary>Lưu tiến độ học</summary>
            <p>
              Đăng nhập cùng một tài khoản trên các thiết bị để đồng bộ tiến độ.
            </p>
            <Link to="/dashboard">Mở góc học tập</Link>
          </details>
          <details>
            <summary>Báo lỗi hoặc góp ý</summary>
            <p>
              Gửi tên bài học, đường dẫn và mô tả vấn đề qua Zalo hoặc email. Nếu đính kèm ảnh màn hình, hãy
              che thông tin cá nhân.
            </p>
          </details>
          <Link to="/forgot-password">Quên mật khẩu?</Link>
          <details>
            <summary>Nguồn học liệu</summary>
            <a href="/hsk-license.txt">Từ vựng · Clement Venard</a>
            <a href="/strokes/ARPHICPL.TXT">Nét chữ · Hanzi Writer Data</a>
            <a href="https://github.com/twitter/twemoji">Twemoji · Twitter và cộng tác viên</a>
            <a href="/pics/license.txt">Giấy phép CC BY 4.0</a>
            <p>Giọng đọc tổng hợp cho bốn ngôn ngữ.</p>
          </details>
        </section>
      </div>
      <div className="sf-bottom">
        <span>© {new Date().getFullYear()} HanLearn</span>
        {status && <span>{status}</span>}
        <button onClick={() => window.scrollTo(0, 0)}>
          Về đầu trang <ArrowUp size={15} />
        </button>
      </div>
    </footer>
  );
}

export function SituationImage({ slug, unit, size = 40 }: { slug: string; unit: number; size?: number }) {
  return (
    <img src={'/course-media/' + slug + '-' + (unit + 1) + '.webp'} alt="" width={size} height={size}
      loading="lazy" decoding="async" style={{ borderRadius: '22%', flexShrink: 0 }} />
  );
}
