import { useStudy } from '../../study/studyData';
import { useState } from 'react';
import { type Example } from '../../study/materials';
import { Examples } from '../../study/components/examples';
const slugs = [
  'chinese-foundation',
  'hsk-1-core',
  'hsk-2-conversation',
  'hsk-3-real-life',
  'hsk-4-reading',
  'hsk-5-academic',
  'hsk-6-advanced',
];
const captions = [
  'Gấu trúc tập viết chữ Hán',
  'Gấu trúc chào bạn trước cổng',
  'Hai bạn trò chuyện bên tách trà',
  'Đi chợ mua trái cây',
  'Đọc sách bên cửa sổ',
  'Nghiên cứu trong thư viện',
  'Phát biểu trước công chúng',
];
type Cover = { slug: string; title: string; coverImageUrl?: string | null; coverImageAlt?: string | null };
export function CourseArt({ course, className }: { course: Cover; className?: string }) {
  const i = Math.max(0, slugs.indexOf(course.slug));
  const custom = course.coverImageUrl && !course.coverImageUrl.endsWith('hanlearn-course-cover.svg');
  const [failed, fail] = useState(false);
  return (
    <img
      className={className}
      width={800}
      height={400}
      loading="lazy"
      decoding="async"
      alt={custom && !failed ? course.coverImageAlt || course.title : captions[i]}
      onError={() => fail(true)}
      src={custom && !failed ? course.coverImageUrl! : '/course-media/level-' + i + '.webp'}
    />
  );
}
export function CourseExamples({ titles }: { titles: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const [current, pick] = useState('');
  const { data: exampleTitles = [] } = useStudy<string[]>('zh','example-titles/1', !!titles.length);
  const available = titles.filter(t => exampleTitles.includes(t));
  const selected = available.includes(current) ? current : available[0];
  const {data,isError,refetch} = useStudy<Example[]>('zh','example/' + (exampleTitles.indexOf(selected)+1), expanded && !!selected);
  if (!selected) return null;
  if (isError) return <button onClick={() => void refetch()}>Tải lại ví dụ</button>;

  return (
    <section className="course-examples">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Ẩn ví dụ' : 'Xem ví dụ'}
      </button>
      {expanded && available.length > 1 && (
        <label>
          Ví dụ theo bài
          <select value={selected} onChange={(e) => pick(e.target.value)}>
            {available.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      {expanded && (data ? <Examples key={selected} rows={data} /> : <p role="status">Đang mở ví dụ…</p>)}
    </section>
  );
}
