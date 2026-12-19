import { mkdirSync, copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
const read = (name) => JSON.parse(readFileSync('catalog/' + name + '.json', 'utf8'));
const words = read('hsk'),
  units = read('units'),
  notes = read('notes'),
  scenes = read('scenes');
const examples = read('examples');
const exchanges = read('zhPairs');
const titles = units.map((x) => x.t);
const trial = {
  titles,
  words: words.slice(0, 30),
  units: units.slice(0, 3),
  notes: notes.slice(0, 3),
  scenes: [],
  examples: examples.slice(0, 3),
  exchanges: exchanges.slice(0, 3),
};
if (trial.words.length !== 30 || trial.words.some((w) => w.l !== 1)) throw Error('Invalid HSK 1 preview');
const full = { titles, words, units, notes, scenes, examples, exchanges };
const audio = Object.fromEntries(
  [...words.map((w, i) => [w, 'w' + i]), ...read('extra').map((w, i) => [w, 'x' + i])].flatMap(([w, id]) => [
    [w.z, id],
    [w.z + '|' + w.p.replaceAll(' ', '').toLowerCase(), id],
  ]),
);
export const catalogs = {
  '/trial/course.json': trial,
  '/members/course.json': full,
  '/members/dialogues.json': read('courseExamples'),
  '/members/voice.json': audio,
};

export function packageCourse() {
  mkdirSync('dist/members', { recursive: true });
  mkdirSync('dist/trial', { recursive: true });
  renameSync('dist/audio', 'dist/members/audio');
  for (const [name, data] of Object.entries(catalogs)) writeFileSync('dist' + name, JSON.stringify(data));
  for (const [key, rows] of [
    ['w', trial.words],
    ['s', trial.units],
  ]) {
    rows.forEach((_, i) =>
      copyFileSync('dist/members/audio/' + key + i + '.mp3', 'dist/trial/' + key + i + '.mp3'),
    );
  }
}
