import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Headphones, Library, MessagesSquare, Shapes, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { levels, starts } from '../courseData';
import { courses, type Lang } from '../worldProgress';
import { getMaterial, type Materials } from '../materials';
import pictures from '../pictures.json';
import { levelLabels, Pic } from './study';
import './catalogSections.css';

const sections = [
  ['levels', 'Trình độ', Library],
  ['chuyen-de', 'Khóa mới', MessagesSquare],
  ['syllabus', 'Bài học', BookOpen],
  ['topics', 'Chủ đề', Shapes],
  ['dialogues', 'Hội thoại', MessagesSquare],
  ['skills', 'Kỹ năng', Headphones],
  ['tools', 'Công cụ', Wrench],
] as const;

export function CatalogLinks() {
  return (
    <div className="catalog-jumps" role="navigation" aria-label="Khám phá khóa học">
      {sections.map(([id, label, Icon]) => (
        <a key={id} href={'#' + id}><Icon size={17} />{label}</a>
      ))}
    </div>
  );
}

const themes = [
  { name: 'Giao tiếp', zh: [3, 7, 20, 26, 37, 41], world: [0, 1, 2, 3, 17, 45] },
  { name: 'Đời sống', zh: [0, 4, 6, 10, 11, 22], world: [5, 6, 7, 8, 12, 20] },
  { name: 'Du lịch', zh: [8, 13, 21, 35, 43, 129], world: [9, 10, 11, 24, 25, 26] },
  { name: 'Học tập và công việc', zh: [12, 23, 61, 78, 100, 121], world: [14, 15, 28, 42, 43, 44] },
];
const hskLevel = (i: number) => starts.findIndex(end => end > i);
function hskPath(i: number) {
  const level = hskLevel(i);
  return '/hoc?level=' + level + '&lesson=' + (i - starts[level - 1] + 1);
}

export function HskCatalog() {
  const [level, choose] = useState(1);
  const { data, isError, refetch } = useQuery({
    queryKey: ['hsk-public-preview'],
    queryFn: async () => {
      const preview = await getMaterial<Pick<Materials, 'titles' | 'examples'>>('/trial/course.json');
      if (!Array.isArray(preview?.titles) || preview.titles.length < starts[levels.length] ||
          !Array.isArray(preview.examples) || !preview.examples.length) {
        throw new Error('Thiếu dữ liệu giới thiệu HSK');
      }
      return preview;
    },
  });
  const start = starts[level - 1];
  const count = starts[level] - start;
  if (!data) return (
    <section id="syllabus" role="status">
      {isError ? <button onClick={() => void refetch()}>Tải lại danh sách bài học</button> : 'Đang tải danh sách bài học…'}
    </section>
  );
  return (
    <>
      <section id="syllabus">
        <h2>Nội dung khóa học</h2>
        <div className="catalog-picker" role="group" aria-label="Trình độ HSK">
          {levels.map(n => <button key={n} aria-pressed={n === level} onClick={() => choose(n)}>HSK {n}</button>)}
        </div>
        <p className="catalog-note">{levelLabels[level - 1]} · {count} bài · {count * 10} mục từ</p>
        {Array.from({ length: Math.ceil(count / 6) }, (_, group) => {
          const first = group * 6;
          const end = Math.min(first + 6, count);
          return (
            <details className="catalog-stage" key={start + first} open={group === 0}>
              <summary>
                <Pic id={pictures.lessons[start + first]} size={28} />
                <span>{data.titles[start + first]} – {data.titles[start + end - 1]}</span>
                <small>Bài {first + 1}–{end}</small><ArrowRight size={16} />
              </summary>
              <div>
                {data.titles.slice(start + first, start + end).map((title, i) => {
                  const id = start + first + i;
                  return (
                    <Link to={hskPath(id)} key={id}>
                      <Pic id={pictures.lessons[id]} size={26} />
                      <b>{first + i + 1}. {title}</b><ArrowRight size={16} />
                    </Link>
                  );
                })}
              </div>
            </details>
          );
        })}
      </section>
      <CatalogSections lang="zh" titles={data.titles} icons={pictures.lessons}
        dialogues={data.examples.slice(0, 3).map((lines, id) => ({
          id, lines: lines.map(line => ({ text: line.z, reading: line.p, vi: line.v })),
        }))} />
    </>
  );
}

type Dialogue = { id: number; lines: { text: string; reading: string; vi: string }[] };
type Props = { lang: Lang | 'zh'; titles: string[]; icons: string[]; dialogues: Dialogue[] };

export function CatalogSections({ lang, titles, icons, dialogues }: Props) {
  const [theme, selectTheme] = useState(0);
  const [scene, selectScene] = useState(0);
  const chinese = lang === 'zh';
  const base = chinese ? '' : courses[lang][2];
  const lesson = (id: number) => chinese ? hskPath(id) : base + '/bai-hoc/' + (id + 1);
  const skills = chinese ? [
    ['Luyện nghe', 'Nghe và chọn chữ Hán', '1f3a7', 'listening'],
    ['Luyện nói', 'Ghi âm và so sánh', '1f399', 'speaking'],
    ['Luyện đọc', 'Đọc và chọn nghĩa', '1f4d6', 'reading'],
    ['Luyện viết', 'Tập viết theo nét', '270d', 'writing'],
  ] : [
    ['Luyện nghe', 'Nghe và chọn nghĩa', '1f3a7', 'listen'],
    ['Luyện nói', 'Ghi âm và so sánh', '1f399', 'luyen-noi'],
    ['Luyện đọc', 'Đọc và chọn nghĩa', '1f4d6', 'read'],
    ['Luyện viết', 'Viết từ và câu', '270d', 'luyen-viet'],
  ];
  return (
    <>
      <section id="topics">
        <h2>Học theo chủ đề <Link to={base + '/chu-de'}>Tất cả chủ đề <ArrowRight size={16} /></Link></h2>
        <div className="catalog-picker" role="group" aria-label="Chủ đề">
          {themes.map(({ name }, i) => (
            <button key={name} aria-pressed={i === theme} onClick={() => selectTheme(i)}>{name}</button>
          ))}
        </div>
        <div className="topic-preview">
          {themes[theme][chinese ? 'zh' : 'world'].map(id => (
            <Link key={id} to={lesson(id)}>
              <Pic id={icons[id]} size={34} />
              <span><small>{chinese ? 'HSK ' + hskLevel(id) + ' · Bài ' + (id - starts[hskLevel(id) - 1] + 1) : 'Bài ' + (id + 1)}</small>
                <b>{titles[id]}</b></span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      </section>
      <section id="dialogues">
        <h2>Hội thoại mẫu <Link to={base + '/hoi-thoai'}>Luyện hội thoại <ArrowRight size={16} /></Link></h2>
        <div className="dialog-preview">
          <div className="catalog-picker" role="group" aria-label="Tình huống">
            {dialogues.map(({ id }, i) => (
              <button key={id} aria-pressed={i === scene} onClick={() => selectScene(i)}>
                <Pic id={icons[id]} size={23} />{titles[id]}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {dialogues[scene].lines.map(({ text, reading, vi }) => (
              <div className="dialog-line" key={text}>
                <strong lang={lang}>{text}</strong>
                {reading && <small>{reading}</small>}
                <span>{vi}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="skills">
        <h2>Luyện kỹ năng <Link to={base + '/ky-nang'}>Chọn bài luyện <ArrowRight size={16} /></Link></h2>
        <div className="study-tiles">
          {skills.map(([name, text, icon, mode]) => (
            <Link key={mode} to={chinese ? hskPath(0) + '&mode=' + mode : mode === 'listen' || mode === 'read' ? base + '/ky-nang?unit=1&exercise=' + mode : base + '/' + mode + '/1'}>
              <Pic id={icon} size={32} />
              <div><strong>{name}</strong><span>{text}</span></div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
