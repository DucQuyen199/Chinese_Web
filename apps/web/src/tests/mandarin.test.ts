import { describe, expect, it } from 'vitest';
import { narrationParts } from '../features/study/mandarin';

describe('long narration', () => {
  const lines = {
  "zh": "每天下午放学以后，我都会跟朋友一起去图书馆看书。今天我们准备先复习上周学过的词语，然后练习用中文介绍自己的家乡。",
  "ja": "今日は友達と一緒に図書館へ行きました。来週の授業で自分の町について話すために、いろいろな本を読んで準備をしました。",
  "ko": "오늘은 친구들과 함께 도서관에 가서 책을 읽었습니다. 다음 주 수업에서 우리 동네를 소개하기 위해 여러 가지 자료를 찾아보았습니다.",
  "en": "After school I usually walk to the library with my friends. Today we are going to review the words that we learned last week and practise introducing our home towns.",
  "vi": "Chiều nay tôi và các bạn sẽ cùng đến thư viện để ôn lại những từ đã học tuần trước. Chúng tôi cũng sẽ luyện cách giới thiệu quê hương mình bằng ngoại ngữ."
};
  for (const lang of Object.keys(lines) as (keyof typeof lines)[]) {
    it('keeps every word in order for ' + lang, () => {
      const text = (lines[lang] + '\n').repeat(16) + '12345';
      const parts = narrationParts(text, lang);
      expect(parts.length).toBeGreaterThan(16);
      const limit = ['zh', 'ko', 'ja'].includes(lang) ? 42 : 110;
      expect(parts.every(part => part.length <= limit && /[\p{L}\p{N}]/u.test(part))).toBe(true);
      const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
      expect(letters(parts.join(''))).toBe(letters(text));
    });
  }
  it('ignores empty input and splits an oversized token without losing its tail', () => {
    expect(narrationParts(' … !! ', 'zh')).toEqual([]);
    expect(narrationParts('a'.repeat(501), 'en').join('')).toBe('a'.repeat(501));
  });
});
