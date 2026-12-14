const courses = {
  zh: ['Tiếng Trung', '中文', '/tieng-trung', '#a83b2e', '#fbe4d0', '你好', '150 bài · HSK 1–6'],
  ja: ['Tiếng Nhật', '日本語', '/tieng-nhat', '#a63360', '#fae1e7', 'こんにちは', '48 bài · Sơ cấp'],
  en: ['Tiếng Anh', 'English', '/tieng-anh', '#235594', '#dcecff', 'Hello', '48 bài · Sơ cấp'],
  ko: ['Tiếng Hàn', '한국어', '/tieng-han', '#156459', '#d4eee6', '안녕하세요', '48 bài · Sơ cấp'],
} as const;
type Lang = Exclude<keyof typeof courses, 'zh'>;
const codes = Object.keys(courses) as (keyof typeof courses)[];
type State = {
  scores: Record<number, number>;
  saved: number[];
  last?: number;
  step?: number;
  mode?: string;
  skills?: string[];
  /** Best exercise score per lesson and type, in percent, keyed "<lesson>-<kind>". */
  drills?: Record<string, number>;
};
function read(id: string): State {
  try {
    const data = JSON.parse(localStorage.getItem(id) || 'null');
    if (data?.scores && Array.isArray(data.saved)) return data;
  } catch {
    /* storage unavailable */
  }
  return { scores: {}, saved: [] };
}
const worldLessons = 48;
const key = (user: string, lang: string) => 'hanlearn-world-v1-' + user + '-' + lang;

export { courses, codes, read, key, worldLessons, type Lang, type State };
