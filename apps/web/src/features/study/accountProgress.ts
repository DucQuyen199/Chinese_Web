import { useEffect, useState, useSyncExternalStore } from 'react';
import { apiGet, apiPost } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';
import { key, read, type Lang, type State } from './worldProgress';

export const languageBits = { zh: 1, ja: 2, en: 4, ko: 8 };
const sidebarKey = (id: string) => 'hanlearn.sidebar.languages.' + id;
const changes = new EventTarget();
function subscribeLanguages(cb: () => void) {
  changes.addEventListener('change', cb);
  window.addEventListener('storage', cb);
  return () => {
    changes.removeEventListener('change', cb);
    window.removeEventListener('storage', cb);
  };
}
export function useLanguages() {
  const id = useAuthStore(s => s.user?.id);
  const mask = useSyncExternalStore(subscribeLanguages, () => id ? get<number>(sidebarKey(id), 15) : 15);
  return { mask, save(mask: number) {
    if (!id) return;
    localStorage.setItem(sidebarKey(id), JSON.stringify(mask));
    changes.dispatchEvent(new Event('change'));
    queueProgress('zh', { sidebarLanguages: mask }, prefix(id));
  }};
}
export function startLanguageSetup(id: string) {
  localStorage.setItem(sidebarKey(id), '-1');
}

type Code = Lang | 'zh';
type Patch = Record<string, boolean | number | string>;
type Snapshot = Partial<Record<Code, Patch>>;
const langs: Code[] = ['zh', 'ja', 'en', 'ko'];
const endpoint = '/language-progress';
const prefix = (id: string) => 'hanlearn-hsk-v1-' + id;
const pending = (id: string, code: Code) => 'pending-v1-' + id + '-' + code;
const current = () => useAuthStore.getState().user?.id;
const listeners = new Set<() => void>();
let status = '';
function report(message: string) {
  status = message;
  listeners.forEach((cb) => cb());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function useSyncStatus() {
  return useSyncExternalStore(subscribe, () => status);
}

function get<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function pack(state: State): Patch {
  const p: Patch = {};
  for (const [n, score] of Object.entries(state.scores)) p['score-' + n] = score;
  for (const n of state.saved) p['save-' + n] = true;
  for (const k of state.skills || []) p[k] = true;
  for (const [k, v] of Object.entries(state.drills || {})) p['drill-' + k] = v;
  if (state.last !== undefined) p.last = [state.last, state.step || 0, state.mode || 'hoc'].join(':');
  return p;
}
function local(id: string, lang: Code): Patch {
  if (lang !== 'zh') return pack(read(key(id, lang)));
  const base = prefix(id);
  const p: Patch = {};
  for (const [k, v] of Object.entries(get<Record<string, boolean>>(base, {}))) {
    if (v && /^\d{1,3}-[0-4]-\d{1,2}$/.test(k)) p[k] = true;
  }
  for (let level = 1; level <= 6; level++)
    get<boolean[]>(base + '-scene-' + level, []).forEach((v, i) => {
      if (v) p['scene-' + level + '-' + i] = true;
    });
  const url = localStorage.getItem(base + '-last')?.replace(/^\/hoc\?/, '/learn?');
  if (url?.startsWith('/learn?') && url.length <= 512) p.last = url;
  return p;
}
export function situationMarks(id: string, lang: Code) {
  return get<Record<string, boolean>>('situ-v1-' + id + '-' + lang, {});
}
export function saveSituation(id: string, lang: Code, mark: string) {
  const marks = { ...situationMarks(id, lang), [mark]: true };
  localStorage.setItem('situ-v1-' + id + '-' + lang, JSON.stringify(marks));
  queueProgress(lang, { [mark]: true }, lang === 'zh' ? prefix(id) : key(id, lang));
}
function hydrate(id: string, lang: Code, p: Patch) {
  const marks = situationMarks(id, lang);
  for (const k of Object.keys(p)) if (k.startsWith('situ-') && p[k]) marks[k] = true;
  localStorage.setItem('situ-v1-' + id + '-' + lang, JSON.stringify(marks));
  if (lang === 'zh') {
    const base = prefix(id);
    const completed: Patch = {};
    for (const [k, v] of Object.entries(p)) if (/^\d/.test(k)) completed[k] = v;
    localStorage.setItem(base, JSON.stringify(completed));
    if (typeof p.last === 'string') localStorage.setItem(base + '-last', p.last);
    for (let i = 1; i <= 6; i++)
      localStorage.setItem(
        base + '-scene-' + i,
        JSON.stringify([0, 1, 2, 3].map((j) => !!p['scene-' + i + '-' + j])),
      );
    return;
  }
  const state: State = { scores: {}, saved: [], skills: [], drills: {} };
  for (const [k, v] of Object.entries(p)) {
    if (k.startsWith('score-')) state.scores[Number(k.slice(6))] = Number(v);
    if (k.startsWith('save-') && v) state.saved.push(Number(k.slice(5)));
    if (k.startsWith('drill-')) state.drills![k.slice(6)] = Number(v);
    if (/^(nghe|noi|doc|viet|hoc)-/.test(k) && v) state.skills!.push(k);
  }
  if (typeof p.last === 'string') {
    const [lesson, step, mode] = p.last.split(':');
    state.last = Number(lesson);
    state.step = Number(step);
    state.mode = mode;
  }
  localStorage.setItem(key(id, lang), JSON.stringify(state));
}

const sending = new Map<string, Promise<void>>();
async function flush(id: string, lang: Code) {
  const k = pending(id, lang);
  if (sending.has(k)) return sending.get(k);
  const job = (async () => {
    while (current() === id) {
      const patch = get<Patch>(k, {});
      if (!Object.keys(patch).length) break;
      await apiPost(endpoint, { account: id, lang, patch });
      const queued = get<Patch>(k, {});
      for (const name of Object.keys(patch)) if (queued[name] === patch[name]) delete queued[name];
      if (Object.keys(queued).length) localStorage.setItem(k, JSON.stringify(queued));
      else localStorage.removeItem(k);
    }
  })();
  sending.set(k, job);
  try {
    await job;
  } finally {
    sending.delete(k);
  }
}
async function retry(id: string) {
  try {
    await Promise.all(langs.map((lang) => flush(id, lang)));
    if (current() === id && !langs.some((l) => localStorage.getItem(pending(id, l))))
      report('');
  } catch {
    if (current() === id) report('Chưa đồng bộ · Sẽ thử lại');
  }
}
export function queueProgress(lang: Code, patch: Patch, storage: string) {
  const id = current();
  if (!id || storage !== (lang === 'zh' ? prefix(id) : key(id, lang)) || !Object.keys(patch).length) return;
  const k = pending(id, lang);
  localStorage.setItem(k, JSON.stringify({ ...get<Patch>(k, {}), ...patch }));
  report('Đang lưu tiến độ…');
  void retry(id);
}
export function storeWorld(lang: Lang, storage: string, state: State) {
  const prev = pack(read(storage)),
    next = pack(state),
    patch: Patch = {};
  for (const [k, v] of Object.entries(next)) if (prev[k] !== v) patch[k] = v;
  for (const k of Object.keys(prev)) if (k.startsWith('save-') && next[k] === undefined) patch[k] = false;
  localStorage.setItem(storage, JSON.stringify(state));
  queueProgress(lang, patch, storage);
}

async function download(id: string) {
  const marker = 'progress-import-v1-' + id;
  if (!localStorage.getItem(marker)) {
    for (const lang of langs) {
      if (current() !== id) return;
      const patch = local(id, lang);
      if (Object.keys(patch).length) await apiPost(endpoint, { account: id, lang, patch, import: true });
    }
    localStorage.setItem(marker, '1');
  }
  await Promise.all(langs.map((lang) => flush(id, lang)));
  if (current() !== id) return;
  const snapshot = await apiGet<Snapshot>(endpoint);
  if (current() !== id) return;
  const mask = snapshot.zh?.sidebarLanguages;
  if (typeof mask === 'number') {
    localStorage.setItem(sidebarKey(id), JSON.stringify(mask));
    changes.dispatchEvent(new Event('change'));
  }
  for (const lang of langs) if (snapshot[lang]) hydrate(id, lang, snapshot[lang]!);
  report('');
}
export function useAccountProgress() {
  const id = useAuthStore((s) => s.user?.id);
  const [ready, loaded] = useState<string>();
  useEffect(() => {
    let alive = true;
    if (!id) {
      report('Khách · Lưu trên trình duyệt');
      loaded(undefined);
      return;
    }
    const resume = () => {
      if (langs.some((l) => get<Patch | null>(pending(id, l), null))) void retry(id);
    };
    const timer = setInterval(resume, 20000);
    window.addEventListener('online', resume);
    download(id)
      .catch(() => {
        if (alive) report('Chưa tải được tiến độ · Đang dùng bản trên máy');
      })
      .finally(() => {
        if (alive) loaded(id);
      });
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('online', resume);
    };
  }, [id]);
  return !id || id === ready;
}
