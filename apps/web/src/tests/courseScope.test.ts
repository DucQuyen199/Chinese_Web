import { afterEach, expect, it, vi } from 'vitest';
import { courseList, currentCourse, rememberCourse, coursePosition, chinesePosition } from '../features/study/courseScope';

afterEach(() => vi.unstubAllGlobals());

it('partitions each curriculum into contiguous courses', () => {
  for (const lang of ['zh', 'ja', 'en', 'ko'] as const) {
    const list = courseList(lang);
    expect(list[0].start).toBe(0);
    expect(list.at(-1)?.end).toBe(lang === 'zh' ? 150 : 66);
    list.slice(1).forEach((level, i) => expect(level.start).toBe(list[i].end));
  }
});

it('continues each course separately and never spills over into the next course', () => {
  const data = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k), setItem: (k: string, v: string) => data.set(k, v) });
  const state = { scores: {}, saved: [], last: 60, step: 3, mode: 'doc' };
  rememberCourse('demo', 3, '50:nghe:2');
  expect(currentCourse('demo', 'en', state.last)).toBe(3);
  expect(coursePosition('demo', 'en', 3, state)).toMatchObject({ next: 50, mode: 'nghe', step: 2 });
  expect(coursePosition('demo', 'en', 5, state)).toMatchObject({ next: 60, mode: 'doc', step: 3 });
  const scores = Object.fromEntries([48,49,50,51,52,53].map(id => [id, 6]));
  expect(coursePosition('demo', 'en', 3, { ...state, scores }).next).toBe(48);
  expect(coursePosition('other', 'en', 3, state).next).toBe(48);
  rememberCourse('zh', 2, '/learn?level=3&lesson=8&mode=writing');
  expect(chinesePosition('zh', 2)).toContain('lesson=8');
  expect(chinesePosition('zh', 1)).toBe('');
});
