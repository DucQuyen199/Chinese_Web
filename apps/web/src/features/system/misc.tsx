import { useQuery } from '@tanstack/react-query';
import { BookOpen, Shield } from 'lucide-react';

import { Link } from 'react-router-dom';
import { apiGet } from '../../api/client';
import { PageHeader } from '../../components/layout';
import { ErrorState, PageSkeleton } from '../../components/states';
import { Badge, Card } from '../../components/ui';

interface HskLevelView { id: string; code: string; name: string; description: string; vocabularyCount: number; learnedCount: number; progressPct: number; courseCount: number; exerciseCount: number }

export function HskPage() { const query = useQuery({ queryKey: ['hsk'], queryFn: () => apiGet<HskLevelView[]>('/hsk') }); return <div className="page-stack hsk-page"><Link className="button button-primary" to="/learn">Học HSK 1–6 · 1.500 mục từ và 150 bài</Link><PageHeader eyebrow="LUYỆN THI HSK" title="Chọn cấp độ, chinh phục mục tiêu" description="Lộ trình theo chuẩn HSK với dữ liệu từ vựng và bài luyện thật trong hệ thống." action={<Badge tone="purple">HSK 1 → HSK 6</Badge>} />{query.isLoading ? <PageSkeleton /> : query.isError ? <ErrorState retry={() => void query.refetch()} /> : <div className="hsk-grid">{query.data?.map((level, index) => <Card className={`hsk-card hsk-${index + 1}`} key={level.id}><div className="hsk-card-top"><span className="hsk-number">{String(index + 1).padStart(2, '0')}</span><Badge tone={index < 2 ? 'red' : index < 4 ? 'orange' : 'purple'}>{level.name}</Badge></div><h2>{level.name}</h2><p>{level.description}</p><div className="hsk-metrics"><span><BookOpen size={14} /> {level.vocabularyCount.toLocaleString('vi-VN')} từ</span><span><Shield size={14} /> {level.exerciseCount} bài luyện</span></div><div className="hsk-progress"><div><span>Đã học {level.learnedCount}/{level.vocabularyCount}</span><strong>{level.progressPct}%</strong></div><div className="progress-track"><span style={{ width: `${level.progressPct}%` }} /></div></div><Link to={index < 4 ? '/learn?level='+(index+1) : '/courses'} className="text-link">Xem lộ trình <ArrowRightIcon /></Link></Card>)}</div>}</div>; }
function ArrowRightIcon() { return <span>→</span>; }

export { NotebookPage, SearchPage, SettingsPage, NotificationsPage } from '../account/member';
