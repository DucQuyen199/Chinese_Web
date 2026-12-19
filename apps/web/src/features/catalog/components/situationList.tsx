import { Link } from 'react-router-dom';
import { ChevronRight, CheckCircle2 } from 'lucide-react';
import catalog from '../../../data/situationCatalog.json';
import { situationMarks } from '../../study/accountProgress';
import { useAuthStore } from '../../../stores/auth.store';
import type { Lang } from '../../study/worldProgress';
import { Pic, SituationImage } from '../../../components/study';
import './situations.css';

export function SituationList({ lang }: { lang: Lang | 'zh' }) {
  const id = useAuthStore(s => s.user?.id);
  const marks = id ? Object.keys(situationMarks(id, lang)) : [];
  return (
    <section id="situations">
      <h2>Khóa giao tiếp thực tế</h2>
      <p className="catalog-note">Mỗi khóa gồm 4 tình huống. Luyện nghe, nói, đọc và viết qua từng lượt hội thoại.</p>
      <div className="situ-list">
        {catalog.map(({ slug, title, goal, icon, units }, i) => (
          <article key={slug}>
            <h3><Pic id={icon} size={32} />{title}</h3>
            <p>{goal}</p>
            {units.map((unit, n) => {
              const count = marks.filter(k => k.startsWith('situ-' + (i * 4 + n) + '-')).length;
              return (
                <Link key={unit} to={'/situations/' + lang + '/' + slug + '/' + (n + 1)}>
                  <SituationImage slug={slug} unit={n} />
                  <span>{n + 1}. {unit}</span>
                  {count === 16 ? <CheckCircle2 size={17} aria-label="Đã hoàn thành" /> :
                    count ? <small>{count}/16</small> : <ChevronRight size={16} />}
                </Link>
              );
            })}
          </article>
        ))}
      </div>
    </section>
  );
}
