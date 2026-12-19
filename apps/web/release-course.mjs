// Only use this in the Docker build stage. Publishes HSK 1-6 (150 lessons of 10 words).
import { readFileSync, writeFileSync } from 'node:fs';
if (process.cwd() !== '/app') throw Error('Run only in the Docker build stage');
const read = (name) => JSON.parse(readFileSync('catalog/' + name + '.json', 'utf8'));
const rows = read('hsk');
const live = rows.filter((w) => w.l >= 1 && w.l <= 6);
// Recording IDs follow catalogue order, so HSK 1-4 must stay first and HSK 5-6 after them.
if (
  live.length !== 1500 ||
  live.some((word, i) => word !== rows[i]) ||
  rows.slice(0, 1200).some((w) => w.l > 4) ||
  rows.slice(1200).some((w) => ![5, 6].includes(w.l))
)
  throw Error('Check the HSK release order and recording IDs');
const sizes = {
  hsk: live.length,
  units: live.length / 10,
  notes: live.length / 10,
  examples: live.length / 10,
  scenes: 6,
};
for (const [name, count] of Object.entries(sizes)) {
  const data = read(name);
  if (data.length < count) throw Error('Incomplete course data: ' + name);
  if (data.length > count) writeFileSync('catalog/' + name + '.json', JSON.stringify(data.slice(0, count)));
}
