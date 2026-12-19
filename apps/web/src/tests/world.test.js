import { it, expect } from 'vitest';
import lessons from '../../catalog/world.json';
import { readFileSync } from 'node:fs';

it('keeps unique multilingual cards and matching audio for every lesson', () => {
  expect(lessons).toHaveLength(worldLessons);
  const ids = lessons.flatMap((l) => l.cards.map((c) => c.id));
  expect(new Set(ids).size).toBe(lessons.length * 6);
  expect(ids.slice(0, 180)).toEqual(Array.from({ length: 180 }, (_, i) => i));
  for (const lesson of lessons) {
    expect(lesson.cards).toHaveLength(6);
    expect(new Set(lesson.cards.map((c) => c.vi)).size).toBe(6);
    for (const lang of ['en', 'ja', 'ko']) {
      expect(lesson.tips[lang]).toBeTruthy();
      expect(new Set(lesson.cards.map((c) => c[lang])).size).toBe(6);
      for (const card of lesson.cards) {
        expect(Object.values(card).every((v) => String(v).trim().length > 0)).toBe(true);
        expect(readFileSync('public/voices/' + lang + '/' + card.id + '.mp3').length).toBeGreaterThan(1000);
      }
    }
  }
});
import scripts from '../../catalog/scripts.json';
it('covers all basic letters and example recordings', () => {
  for (const [lang, n] of Object.entries({ ja: 46, en: 26, ko: 24 })) {
    expect(new Set(scripts[lang].map((c) => c.letter)).size).toBe(n);
    for (const c of scripts[lang]) {
      expect(c.example && c.vi && c.sound).toBeTruthy();
      expect(readFileSync('public/voices/' + lang + '/' + c.id + '.mp3').length).toBeGreaterThan(1000);
    }
  }
});

import dialogs from '../../catalog/dialogs.json';
it('provides a voiced exchange per topic in each course', () => {
  const bank = Object.fromEntries([...lessons.flatMap((l) => l.cards), ...dialogs.extra].map((c) => [c.id, c]));
  expect(dialogs.pairs).toHaveLength(lessons.length);
  for (const pair of dialogs.pairs) {
    expect(pair).toHaveLength(2);
    for (const id of pair) {
      expect(bank[id].id).toBe(id);
      for (const lang of ['ja', 'en', 'ko']) {
        expect(bank[id][lang]).toBeTruthy();
        expect(readFileSync('public/voices/' + lang + '/' + id + '.mp3').length).toBeGreaterThan(500);
      }
    }
  }
});

import extra from '../../catalog/worldExtra.json';
it('adds six voiced extra words to every lesson', () => {
  expect(extra).toHaveLength(lessons.length);
  const ids = extra.flatMap((g) => g.map((c) => c.id));
  const core = lessons.flatMap((l) => l.cards.map((c) => c.id));
  expect(new Set([...ids, ...core, ...dialogs.extra.map((c) => c.id)]).size).toBe(ids.length + core.length + dialogs.extra.length);
  for (const id of ids) expect(id >= 300 && !(id >= 200 && id < 246)).toBe(true);
  extra.forEach((group, i) => {
    expect(group).toHaveLength(6);
    const core = new Set(lessons[i].cards.map((c) => c.vi));
    for (const card of group) {
      expect(core.has(card.vi)).toBe(false);
      for (const lang of ['en', 'ja', 'ko']) {
        expect(card[lang]).toBeTruthy();
        expect(readFileSync('public/voices/' + lang + '/' + card.id + '.mp3').length).toBeGreaterThan(500);
      }
      expect(card.jp && card.kr).toBeTruthy();
    }
  });
});

import { worldLevels, worldLessons } from '../features/study/worldProgress';
it('groups every stage into exactly one proficiency level per language', () => {
  for (const levels of Object.values(worldLevels)) {
    expect(levels.flatMap((l) => l.stages)).toEqual(Array.from({ length: lessons.length / 6 }, (_, i) => i));
    for (const level of levels) expect(level.code && level.name && level.about).toBeTruthy();
  }
});

import ja from '../../catalog/lessonDetails/ja.json';
import en from '../../catalog/lessonDetails/en.json';
import ko from '../../catalog/lessonDetails/ko.json';
it('gives every lesson grammar, a dialogue, a reading and a culture note', () => {
  for (const [lang, details] of Object.entries({ ja, en, ko })) {
    expect(details).toHaveLength(lessons.length);
    for (const d of details) {
      const lines = [...d.g.flatMap((g) => g[2]), ...d.d];
      expect(d.g).toHaveLength(2);
      for (const [form, use, examples] of d.g) expect(form && use && examples.length === 2).toBeTruthy();
      expect(d.d).toHaveLength(6);
      for (const [text, roman, vi] of lines) {
        expect(text.trim() && vi.trim()).toBeTruthy();
        // English needs no romanisation; Japanese and Korean always show it.
        expect(Boolean(roman.trim())).toBe(lang !== 'en');
      }
      const [text, roman, vi, question, options, answer] = d.r;
      expect(text && vi && question).toBeTruthy();
      expect(Boolean(roman)).toBe(lang !== 'en');
      expect(new Set(options).size).toBe(4);
      expect(answer).toBeGreaterThanOrEqual(0);
      expect(answer).toBeLessThan(4);
      expect(d.c.length).toBeGreaterThan(40);
    }
  }
});

it('keeps the advanced lessons within the progress API card range', () => {
  expect(worldLessons).toBe(66);
  const ids = lessons.slice(48).flatMap((l, i) => [...l.cards, ...extra[i + 48]].map(c => c.id));
  expect(ids).toEqual(Array.from({ length: 216 }, (_, i) => 708 + i));
  expect([worldLevels.en, worldLevels.ja, worldLevels.ko].map(ls => ls.at(-1).code)).toEqual(['C2', 'N1', 'TOPIK 6']);
});
