import { describe, expect, it } from 'vitest';
import { matchesAnswer, type StudyLanguage } from '../features/study/grading';
import words from '../../catalog/hsk.json';
import units from '../../catalog/units.json';
import scenes from '../../catalog/scenes.json';
import world from '../../catalog/world.json';
import situations from '../../catalog/situations.json';

describe('lesson grading', () => {
  it('rejects missing, extra and different words', () => {
    expect(matchesAnswer('', '', 'zh')).toBe(false);
    expect(matchesAnswer('？！', '我爱你', 'zh')).toBe(false);
    expect(matchesAnswer('爸爸喝茶', '爸爸爱喝茶。', 'zh')).toBe(false);
    expect(matchesAnswer('I can swim', "I can't swim.", 'en', true)).toBe(false);
    expect(matchesAnswer('a part', 'apart', 'en')).toBe(false);
    expect(matchesAnswer('학교에 가요', '학교에 안 가요', 'ko', true)).toBe(false);
    expect(matchesAnswer('学生です', '学生でした', 'ja')).toBe(false);
  });

  it('handles case, punctuation and speech spacing', () => {
    expect(matchesAnswer('  HELLO  world! ', 'Hello, world.', 'en')).toBe(true);
    expect(matchesAnswer('我 爱 你', '我爱你。', 'zh', true)).toBe(true);
    expect(matchesAnswer('学校 に 行きます', '学校に行きます。', 'ja', true)).toBe(true);
    expect(matchesAnswer('학교에가요', '학교에 가요.', 'ko', true)).toBe(true);
    expect(matchesAnswer('학교에가요', '학교에 가요.', 'ko')).toBe(false);
  });

  it('checks every word, sample sentence and dialogue in all four languages', () => {
    function check(text: string, lang: StudyLanguage) {
      for (const speech of [false, true]) {
        expect(matchesAnswer(text, text, lang, speech)).toBe(true);
        expect(matchesAnswer(text + '错', text, lang, speech)).toBe(false);
      }
    }
    expect(words.length).toBe(1500);
    expect(units.length).toBe(150);
    expect(world.length).toBe(66);
    expect(situations.length).toBe(24);
    for (const { z } of [...words, ...units]) check(z, 'zh');
    for (const s of scenes) {
      check(s.say, 'zh');
      check(s.sample, 'zh');
    }
    for (const lang of ['en', 'ja', 'ko'] as const)
      for (const lesson of world) for (const card of lesson.cards) check(card[lang], lang);
    for (const lang of ['zh', 'en', 'ja', 'ko'] as const)
      for (const unit of situations) for (const line of unit) check(line[lang], lang);
  });
});
