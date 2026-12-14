import type words from './hsk.json';
export const starts = [0, 15, 30, 60, 120, 135, 150];
/** Published HSK levels; lesson ranges come from `starts`. */
export const levels = [1, 2, 3, 4, 5, 6];
export function makeDeck(rows: typeof words, member = true) {
  const deck = rows
    .map((w, i) => ({ ...w, a: (member ? '/members/audio/w' : '/trial/w') + i + '.mp3' }))
    .sort((a, b) => a.l - b.l);
  // Keep the example's target word in its own ten-word lesson.
  for (const [left, right] of [
    ['否则', '符合'],
    ['感动', '感觉'],
  ]) {
    const a = deck.findIndex((w) => w.z === left),
      b = deck.findIndex((w) => w.z === right);
    if (a >= 0 && b >= 0) [deck[a], deck[b]] = [deck[b], deck[a]];
  }
  return deck;
}
export const contexts: Record<string, string> = {
  对đúng: '你说得对。',
  '对đối với': '他对我很好。',
  '过đi qua': '过马路',
  '过đã từng': '我去过北京。',
  等chờ: '等朋友',
  '等vân vân': '苹果、香蕉等',
  '得phải, cần': '我得走了。',
  '得trợ từ bổ ngữ': '跑得快',
  长dài: '很长',
  '长lớn lên': '长大',
  只chỉ: '只有',
  '只con (lượng từ)': '一只猫',
  '还vẫn còn': '还在',
  '还trả lại': '还书',
};
