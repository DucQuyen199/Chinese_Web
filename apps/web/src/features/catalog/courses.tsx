import { CourseArt, CourseExamples } from './components/courseArt';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CheckCircle2, Clock3, PlayCircle, Search, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { type CSSProperties, useState } from 'react';
import { apiGet } from '../../api/client';
import { PageHeader } from '../../components/layout';
import { ErrorState, PageSkeleton } from '../../components/states';
import { Badge, Button, Card, EmptyState, ProgressBar, SectionHeading } from '../../components/ui';
import type { Course } from '../../types';

interface CourseList {
  items: Course[];
  pagination: { total: number };
}

export function CoursesPage() {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const query = useQuery({
    queryKey: ['courses', search, level],
    queryFn: () => apiGet<CourseList>('/courses', { search: search || undefined, level: level || undefined }),
  });
  return (
    <div className="page-stack courses-page">
      <PageHeader
        eyebrow="THƯ VIỆN HỌC TẬP"
        title="Thư viện khóa học"
        description="Chọn cấp độ hoặc tìm khóa học theo tên và chủ đề."
        action={
          <Link className="button button-secondary button-md" to="/learn">
            Lộ trình 150 bài HSK <ArrowRight size={16} />
          </Link>
        }
      />
      <div className="catalog-toolbar">
        <div className="catalog-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm khóa học, chủ đề…"
            aria-label="Tìm khóa học"
          />
        </div>
        <div className="filter-pills">
          <button className={!level ? 'active' : ''} onClick={() => setLevel('')}>
            Tất cả
          </button>
          {['HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'].map((item) => (
            <button className={level === item ? 'active' : ''} key={item} onClick={() => setLevel(item)}>
              {item.replace('HSK', 'HSK ')}
            </button>
          ))}
        </div>
        {(level || search) && (
          <Button
            variant="secondary"
            onClick={() => {
              setLevel('');
              setSearch('');
            }}
          >
            Xóa lọc
          </Button>
        )}
      </div>
      {query.isLoading ? (
        <PageSkeleton />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : query.data?.items.length ? (
        <div className="catalog-grid">
          {query.data.items.map((course) => (
            <CourseCard course={course} key={course.id} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon="⌕"
          title="Chưa tìm thấy khóa học"
          description="Thử từ khóa khác hoặc xem toàn bộ lộ trình."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setLevel('');
              }}
            >
              Xóa bộ lọc
            </Button>
          }
        />
      )}
    </div>
  );
}

function CourseCard({ course }: { course: Course }) {
  return (
    <Link to={`/courses/${course.slug}`} className="catalog-card">
      <div className="catalog-art" style={{ background: course.coverColor }}>
        <CourseArt course={course} />
        {course.demoVideoUrl && (
          <b className="course-demo-badge">
            <PlayCircle size={13} /> Video demo
          </b>
        )}
      </div>
      <div className="catalog-card-body">
        <div className="course-meta">
          <Badge
            tone={course.level.code === 'HSK1' ? 'red' : course.level.code === 'HSK2' ? 'orange' : 'purple'}
          >
            {course.level.name}
          </Badge>
          <span>{course.category.name}</span>
        </div>
        <h3>{course.title}</h3>
        <p>{course.summary || course.subtitle}</p>
        <div className="course-stats">
          <span>
            <BookOpen size={14} /> {course.lessonCount ?? 0} bài học
          </span>
          <span>
            <Clock3 size={14} /> {course.durationHours} giờ
          </span>
        </div>
        <div className="course-card-footer">
          <span className="course-free">Miễn phí</span>
          <span className="text-link">
            Xem chi tiết <ArrowRight size={15} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function CourseDetailPage() {
  const { slug = '' } = useParams();
  const query = useQuery({ queryKey: ['course', slug], queryFn: () => apiGet<Course>(`/courses/${slug}`) });
  if (query.isLoading) return <PageSkeleton />;
  if (query.isError || !query.data)
    return <ErrorState message="Không thể tải thông tin khóa học." retry={() => void query.refetch()} />;
  const course = query.data;
  const lessonTotal = course.modules?.reduce((sum, module) => sum + module.lessons.length, 0) ?? 0;
  const done =
    course.modules?.reduce(
      (sum, module) =>
        sum + module.lessons.filter((lesson) => lesson.progress?.status === 'COMPLETED').length,
      0,
    ) ?? 0;
  const firstLesson = course.modules?.[0]?.lessons[0];
  const summary = course.summary || course.subtitle;
  return (
    <div className="page-stack course-detail-page">
      <Link to="/courses" className="back-link">
        <ArrowRight size={15} className="back-arrow" /> Tất cả khóa học
      </Link>
      <section
        className="course-detail-hero"
        style={{ '--detail-color': course.coverColor } as CSSProperties}
      >
        <div className="detail-hero-copy">
          <Badge tone="neutral">
            {course.level.name} · {course.category.name}
          </Badge>
          <h1>{course.title}</h1>
          <p className="detail-subtitle">{summary}</p>
          <div className="detail-meta">
            <span>
              <BookOpen size={16} /> {lessonTotal} bài học
            </span>
            <span>
              <Clock3 size={16} /> {course.durationHours} giờ học
            </span>
            <span>
              <Users size={16} /> Cộng đồng học viên
            </span>
          </div>
          <Link
            to={firstLesson ? `/lessons/${firstLesson.id}` : '#'}
            className="button button-primary button-lg"
          >
            {done > 0 ? 'Tiếp tục học' : 'Bắt đầu học'} <ArrowRight size={17} />
          </Link>
        </div>
        <div className="detail-hero-visual">
          <CourseArt course={course} className="detail-cover-image" />
        </div>
      </section>
      <CourseExamples titles={course.modules?.flatMap((m) => m.lessons.map((l) => l.title)) || []} />
      {course.demoVideoUrl && (
        <Card className="course-demo-card">
          <h2>Xem trước lộ trình</h2>
          <DemoVideo course={course} />
        </Card>
      )}
      <div className="detail-layout">
        <main>
          <SectionHeading
            eyebrow="NỘI DUNG KHÓA HỌC"
            title="Lộ trình học tập"
            description={`${lessonTotal} bài học · được sắp xếp từ nền tảng đến thực hành.`}
          />
          <div className="curriculum-list">
            {course.modules?.map((module, moduleIndex) => (
              <Card className="module-card" key={module.id}>
                <div className="module-heading">
                  <span className="module-number">0{moduleIndex + 1}</span>
                  <div>
                    <h3>{module.title}</h3>
                    <p>{module.subtitle}</p>
                  </div>
                  <span className="module-count">{module.lessons.length} bài</span>
                </div>
                <div className="module-lessons">
                  {module.lessons.map((lesson) => (
                    <Link to={`/lessons/${lesson.id}`} className="module-lesson" key={lesson.id}>
                      <span
                        className={
                          lesson.progress?.status === 'COMPLETED' ? 'lesson-status done' : 'lesson-status'
                        }
                      >
                        {lesson.progress?.status === 'COMPLETED' ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <span>{lesson.sortOrder}</span>
                        )}
                      </span>
                      <span className="module-lesson-copy">
                        <strong>{lesson.title}</strong>
                        <small>{lesson.summary}</small>
                      </span>
                      <span className="module-lesson-time">
                        <Clock3 size={14} /> {lesson.durationMinutes} phút
                      </span>
                      <ArrowRight size={15} />
                    </Link>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </main>
        <aside className="detail-aside">
          {course.description && course.description !== summary && (
            <Card>
              <h3>Về khóa học</h3>
              <p>{course.description}</p>
            </Card>
          )}
          <Card className="progress-summary">
            <div className="card-overline">TIẾN ĐỘ CỦA BẠN</div>
            <div className="progress-summary-top">
              <strong>{course.progress?.progressPct ?? 0}%</strong>
              <span>
                {done}/{lessonTotal} bài
              </span>
            </div>
            <ProgressBar value={course.progress?.progressPct ?? 0} color={course.coverColor} />
            <p>
              {done
                ? 'Bạn đang đi rất tốt. Giữ nhịp này nhé!'
                : 'Bắt đầu bài học đầu tiên để ghi lại tiến độ.'}
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function DemoVideo({ course }: { course: Course }) {
  const url = course.demoVideoUrl || '';
  const youtube = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]+)/i);
  const vimeo = url.match(/vimeo\.com\/(\d+)/i);
  if (youtube || vimeo)
    return (
      <iframe
        className="course-demo-player"
        src={
          youtube
            ? `https://www.youtube.com/embed/${youtube[1]}`
            : `https://player.vimeo.com/video/${vimeo?.[1]}`
        }
        title={`Video demo ${course.title}`}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  return (
    <video
      className="course-demo-player"
      controls
      preload="metadata"
      poster={course.demoVideoThumbnailUrl || course.coverImageUrl || undefined}
      src={url}
    >
      Trình duyệt không hỗ trợ video demo.
    </video>
  );
}
