import { expect, it } from 'vitest';
import words from '../../catalog/hsk.json';
import examples from '../../catalog/examples.json';
import courseExamples from '../../catalog/courseExamples.json';
import { contexts } from './contextFixtures';
import { makeDeck, starts } from '../features/study/courseData';
import units from '../../catalog/units.json';
import notes from '../../catalog/notes.json';
import scenes from '../../catalog/scenes.json';

const deck = makeDeck(words);
it('restricts trial audio to HSK 1 lessons 1 to 3', () => {
  const trial = makeDeck(words.slice(0, 30), false);
  expect(trial).toHaveLength(30);
  expect(trial.every((word, i) => word.a === '/trial/w' + i + '.mp3' && word.l === 1)).toBe(true);
});
it('covers all HSK 1–6 entries and distinct readings', () => {
  expect(new Set(deck.map((w) => JSON.stringify([w.z, w.p, w.v]))).size).toBe(1500);
  expect(new Set(deck.map((w) => w.a)).size).toBe(1500);
  expect(units).toHaveLength(150);
  expect(notes).toHaveLength(150);
  expect(scenes).toHaveLength(6);
  for (const [index, size] of [150, 150, 300, 600, 150, 150].entries()) {
    const words = deck.slice(starts[index] * 10, starts[index + 1] * 10);
    expect(words).toHaveLength(size);
    expect(words.every((w) => w.l === index + 1 && w.p && w.v && w.z)).toBe(true);
    const scene = scenes[index];
    expect(new Set(scene.opts).size).toBe(4);
    expect(new Set(scene.answers).size).toBe(4);
    expect(scene.text && scene.talk && scene.vi && scene.sample).toBeTruthy();
  }
});

it('connects every lesson to a sentence and avoids ambiguous prompts', () => {
  units.forEach((unit, i) => {
    const words = deck.slice(i * 10, i * 10 + 10);
    expect(words.some((w) => unit.z.includes(w.z))).toBe(true);
    expect(unit.p && unit.v && unit.t && notes[i]).toBeTruthy();
    for (const w of words) {
      expect(
        new Set(words.filter((t) => t.p !== w.p && t.z !== w.z).map((t) => t.z)).size,
      ).toBeGreaterThanOrEqual(3);
      expect(new Set(words.filter((t) => t.v !== w.v).map((t) => t.v)).size).toBeGreaterThanOrEqual(3);
      if (deck.some((t) => t.z === w.z && t.v !== w.v)) expect(contexts[w.z + w.v]).toBeTruthy();
    }
  });
});

it('pairs every lesson with a translated two-turn conversation', () => {
  expect(examples).toHaveLength(units.length);
  expect(Object.keys(courseExamples)).toHaveLength(21);
  const pairs = [...examples, ...Object.values(courseExamples)];
  expect(new Set(pairs.map((pair) => pair[0].z)).size).toBe(pairs.length);
  for (const pair of pairs) {
    expect(pair).toHaveLength(2);
    for (const line of pair) expect(line.z && line.p && line.v).toBeTruthy();
  }
});
