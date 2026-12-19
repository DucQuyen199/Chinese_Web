import { starts, levels } from './courseData';
import { key, levelLabel, levelOfStage, worldLevels, type Lang, type State } from './worldProgress';

export type Code = Lang | 'zh';
export function courseList(code: Code) {
  return code === 'zh'
    ? levels.map((n, i) => ({ label: 'HSK ' + n, start: starts[i], end: starts[i + 1] }))
    : worldLevels[code].map(level => ({
        label: levelLabel(code, level),
        start: level.stages[0] * 6,
        end: (level.stages[level.stages.length - 1] + 1) * 6,
      }));
}

export function storageKey(user: string, code: Code) {
  return code === 'zh' ? 'hanlearn-hsk-v1-' + user : key(user, code);
}

export const preferenceKey = (user: string) => 'hanlearn.dashboard.language.' + user;
export function rememberLanguage(user: string, code: Code) {
  try { localStorage.setItem(preferenceKey(user), code); } catch { /* session only */ }
}

function get(name: string) {
  try { return localStorage.getItem(name); } catch { return null; }
}

export function currentCourse(storage: string, code: Code, last?: number) {
  const raw = get(storage + ':course');
  if (raw && courseList(code)[Number(raw)]) return Number(raw);
  if (code === 'zh') {
    const n = Number(new URLSearchParams(get(storage + '-last')?.split('?')[1]).get('level'));
    return levels.includes(n) ? n - 1 : 0;
  }
  return levelOfStage(code, Math.floor((last ?? 0) / 6));
}

export function rememberCourse(storage: string, index: number, position?: string) {
  try {
    localStorage.setItem(storage + ':course', String(index));
    if (position) localStorage.setItem(storage + ':position:' + index, position);
  } catch { /* URL navigation still works when storage is disabled. */ }
}

export function chinesePosition(storage: string, index: number) {
  const last = get(storage + '-last')?.replace(/^\/hoc\?/, '/learn?');
  for (const url of [last, get(storage + ':position:' + index)]) {
    if (!url?.startsWith('/learn?')) continue;
    const q = new URLSearchParams(url.slice(7));
    if ((Number(q.get('level')) || 1) === index + 1 && Number(q.get('lesson')) > 0) return url;
  }
  return '';
}

export function coursePosition(storage: string, code: Lang, index: number, state: State) {
  const { start, end } = courseList(code)[index];
  const inside = (n: number) => Number.isInteger(n) && n >= start && n < end;
  const [id, mode, step] = (get(storage + ':position:' + index) || '').split(':');
  const last = state.last !== undefined && inside(state.last) ? state.last : id ? Number(id) : -1;
  const resume = inside(last) && state.scores[last] !== 6;
  let next = start;
  while (next < end && state.scores[next] === 6) next++;
  return {
    next: resume ? last : next === end ? start : next,
    mode: resume ? (last === state.last ? state.mode : mode) : undefined,
    step: resume ? (last === state.last ? state.step : Number(step) || 0) : 0,
    resume,
  };
}
