const courses = {
  zh: ['Tiếng Trung', '中文', '/tieng-trung', '#a83b2e', '#fbe4d0', '你好', '150 bài · HSK 1–6'],
  ja: ['Tiếng Nhật', '日本語', '/tieng-nhat', '#a63360', '#fae1e7', 'こんにちは', '48 bài · JLPT N5–N3'],
  en: ['Tiếng Anh', 'English', '/tieng-anh', '#235594', '#dcecff', 'Hello', '48 bài · CEFR A1–B1'],
  ko: ['Tiếng Hàn', '한국어', '/tieng-han', '#156459', '#d4eee6', '안녕하세요', '48 bài · TOPIK 1–3'],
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
/** A proficiency level: its label, a short name, what it covers, and its stages (6 lessons each). */
type Level = { code: string; name: string; about: string; stages: number[] };
/** Course levels mapped onto each language's own scale, like HSK for Chinese. */
const worldLevels: Record<Lang, Level[]> = {
  ja: [
    { code: 'N5', name: 'Sơ cấp 1', about: 'Tương đương JLPT N5: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'N4', name: 'Sơ cấp 2', about: 'Tương đương JLPT N4: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'N3', name: 'Trung cấp', about: 'Hướng tới JLPT N3: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
  ],
  en: [
    { code: 'A1', name: 'Sơ cấp', about: 'Tương đương CEFR A1: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'A2', name: 'Sơ trung cấp', about: 'Tương đương CEFR A2: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'B1', name: 'Trung cấp', about: 'Hướng tới CEFR B1: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
  ],
  ko: [
    { code: 'TOPIK 1', name: 'Sơ cấp 1', about: 'Tương đương TOPIK cấp 1: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'TOPIK 2', name: 'Sơ cấp 2', about: 'Tương đương TOPIK cấp 2: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'TOPIK 3', name: 'Trung cấp 1', about: 'Hướng tới TOPIK cấp 3: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
  ],
};
/** Index of the level that contains a stage (0-based). */
const levelOfStage = (lang: Lang, stage: number) =>
  Math.max(0, worldLevels[lang].findIndex((l) => l.stages.includes(stage)));
/** Exam scale shown before level codes, e.g. "JLPT N5", "CEFR A1", "TOPIK 1". */
const levelLabel = (lang: Lang, level: Level) => (lang === 'ja' ? 'JLPT ' : lang === 'en' ? 'CEFR ' : '') + level.code;
const key = (user: string, lang: string) => 'hanlearn-world-v1-' + user + '-' + lang;

export { courses, codes, read, key, worldLessons, worldLevels, levelOfStage, levelLabel, type Lang, type State, type Level };
