import type { makeDeck } from './courseData';
import type words from '../../../catalog/hsk.json';
import type units from '../../../catalog/units.json';
import type scenes from '../../../catalog/scenes.json';

export type Example = { z: string; p: string; v: string };
type Catalog = {
  exchanges: { title: string; zh: string[]; vi: string[] }[];
  examples: Example[][];
  titles: string[];
  words: typeof words;
  units: typeof units;
  notes: string[];
  scenes: typeof scenes;
};
export type Materials = Omit<Catalog, 'words'> & { deck: ReturnType<typeof makeDeck> };
