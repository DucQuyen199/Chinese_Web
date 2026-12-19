import type words from '../../../catalog/hsk.json';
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
