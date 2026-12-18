const courses = {
  zh: ['Tiếng Trung', '中文', '/chinese', '#a83b2e', '#fbe4d0', '你好', '150 bài · HSK 1–6'],
  ja: ['Tiếng Nhật', '日本語', '/japanese', '#a63360', '#fae1e7', 'こんにちは', '66 bài · JLPT N5–N1'],
  en: ['Tiếng Anh', 'English', '/english', '#235594', '#dcecff', 'Hello', '66 bài · CEFR A1–C2'],
  ko: ['Tiếng Hàn', '한국어', '/korean', '#156459', '#d4eee6', '안녕하세요', '66 bài · TOPIK 1–6'],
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
const worldLessons = 66;
/** A proficiency level: its label, a short name, what it covers, and its stages (6 lessons each). */
type Level = { code: string; name: string; about: string; stages: number[] };
/** Course levels mapped onto each language's own scale, like HSK for Chinese. */
const worldLevels: Record<Lang, Level[]> = {
  ja: [
    { code: 'N5', name: 'Sơ cấp 1', about: 'Tương đương JLPT N5: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'N4', name: 'Sơ cấp 2', about: 'Tương đương JLPT N4: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'N3', name: 'Trung cấp', about: 'Hướng tới JLPT N3: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
    { code: 'N2', name: 'Trung cao cấp', about: 'Thương lượng, xử lý khiếu nại và đề xuất giải pháp trong cộng đồng.', stages: [8] },
    { code: 'N1', name: 'Cao cấp', about: 'Phản biện nghiên cứu, phân tích hàm ý và sắc thái văn học.', stages: [9, 10] },
  ],
  en: [
    { code: 'A1', name: 'Sơ cấp', about: 'Tương đương CEFR A1: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'A2', name: 'Sơ trung cấp', about: 'Tương đương CEFR A2: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'B1', name: 'Trung cấp', about: 'Hướng tới CEFR B1: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
    { code: 'B2', name: 'Trung cao cấp', about: 'Thương lượng, xử lý khiếu nại và đề xuất giải pháp trong cộng đồng.', stages: [8] },
    { code: 'C1', name: 'Nâng cao', about: 'Đánh giá bằng chứng, lập luận về chính sách và kiểm chứng nguồn tin.', stages: [9] },
    { code: 'C2', name: 'Thành thạo', about: 'Đọc hàm ý, phân tích giọng điệu, ẩn dụ và lựa chọn của dịch giả.', stages: [10] },
  ],
  ko: [
    { code: 'TOPIK 1', name: 'Sơ cấp 1', about: 'Tương đương TOPIK cấp 1: chào hỏi, giới thiệu, số đếm, mua sắm, hỏi đường và đi lại.', stages: [0, 1, 2] },
    { code: 'TOPIK 2', name: 'Sơ cấp 2', about: 'Tương đương TOPIK cấp 2: sinh hoạt tại nhà, du lịch, thói quen, ngày tháng, cảm xúc.', stages: [3, 4, 5] },
    { code: 'TOPIK 3', name: 'Trung cấp 1', about: 'Hướng tới TOPIK cấp 3: dịch vụ, giải trí, công việc, email, phỏng vấn và tình huống khẩn cấp.', stages: [6, 7] },
    { code: 'TOPIK 4', name: 'Trung cấp 2', about: 'Thương lượng, xử lý khiếu nại và đề xuất giải pháp trong cộng đồng.', stages: [8] },
    { code: 'TOPIK 5', name: 'Cao cấp 1', about: 'Đánh giá bằng chứng, lập luận về chính sách và kiểm chứng nguồn tin.', stages: [9] },
    { code: 'TOPIK 6', name: 'Cao cấp 2', about: 'Đọc hàm ý, phân tích giọng điệu, ẩn dụ và lựa chọn của dịch giả.', stages: [10] },
  ],
};
/** Index of the level that contains a stage (0-based). */
const levelOfStage = (lang: Lang, stage: number) =>
  Math.max(0, worldLevels[lang].findIndex((l) => l.stages.includes(stage)));
/** Exam scale shown before level codes, e.g. "JLPT N5", "CEFR A1", "TOPIK 1". */
const levelLabel = (lang: Lang, level: Level) => (lang === 'ja' ? 'JLPT ' : lang === 'en' ? 'CEFR ' : '') + level.code;
const key = (user: string, lang: string) => 'hanlearn-world-v1-' + user + '-' + lang;

export { courses, codes, read, key, worldLessons, worldLevels, levelOfStage, levelLabel, type Lang, type State, type Level };
