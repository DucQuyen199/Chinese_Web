import { expect, it } from 'vitest';
import catalog from '../data/situationCatalog.json';
import scripts from '../../catalog/situations.json';
import { codes } from '../features/study/worldProgress';

it('has four complete dialogues per course with unique choices in every language', () => {
  expect(new Set(catalog.map(item => item.slug)).size).toBe(6);
  expect(scripts).toHaveLength(24);
  for (const course of catalog) expect(course.units).toHaveLength(4);
  for (const lines of scripts) {
    expect(lines).toHaveLength(4);
    for (const lang of [...codes, 'vi'] as const) {
      const sentences = lines.map(line => line[lang].trim());
      expect(new Set(sentences).size).toBe(4);
      expect(sentences.every(text => text.length > 0 && text.length <= 200)).toBe(true);
    }
  }
});
