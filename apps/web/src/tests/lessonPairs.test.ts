import { expect, test } from 'vitest';
import zh from '../../catalog/zhPairs.json';
import world from '../../catalog/worldPairs.json';
import units from '../../catalog/units.json';
import lessons from '../../catalog/world.json';
import examples from '../../catalog/examples.json';
import en from '../../catalog/lessonDetails/en.json';
import ja from '../../catalog/lessonDetails/ja.json';
import ko from '../../catalog/lessonDetails/ko.json';

for (const lang of ['zh', 'en', 'ja', 'ko'] as const) {
  test(lang + ' has a new translated exchange for every lesson in order', () => {
    const titles = lang === 'zh' ? units.map(u => u.t) : lessons.map(l => l.title);
    const rows = lang === 'zh' ? zh : world;
    expect(rows.map(r => r.title)).toEqual(titles);
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      const lines = lang === 'zh' ? zh[i].zh : world[i][lang];
      const previous = JSON.stringify({ zh: examples, en, ja, ko }[lang][i]);
      expect(lines).toHaveLength(2);
      expect(row.vi).toHaveLength(2);
      lines.forEach((line, j) => {
        expect(line.trim()).toBeTruthy();
        expect(row.vi[j].trim()).toBeTruthy();
        expect(previous.includes(line), line).toBe(false);
        expect(seen.has(line), line).toBe(false);
        seen.add(line);
      });
    });
  });
}
