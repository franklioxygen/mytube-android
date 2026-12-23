import {
  createRandomRank,
  getProgressPercent,
  shuffleByRank,
} from '../../../src/features/home/utils/videoList';

const items = (...ids: string[]) => ids.map(id => ({ id }));
const idsOf = (list: { id: string }[]) => list.map(item => item.id).join('');

/** Deterministic stand-in for Math.random. */
function lcg(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

describe('shuffleByRank', () => {
  test('keeps the order when the same videos come back in another order', () => {
    const rank = createRandomRank();
    const first = idsOf(shuffleByRank(items('a', 'b', 'c', 'd', 'e'), rank));
    expect(idsOf(shuffleByRank(items('e', 'c', 'a', 'd', 'b'), rank))).toBe(first);
  });

  test('added and removed videos do not move the others', () => {
    const rank = createRandomRank();
    const first = idsOf(shuffleByRank(items('a', 'b', 'c', 'd'), rank));
    const grown = idsOf(shuffleByRank(items('x', 'a', 'b', 'c', 'd'), rank));
    expect(grown.replace('x', '')).toBe(first);
    expect(idsOf(shuffleByRank(items('a', 'c', 'd'), rank))).toBe(first.replace('b', ''));
  });

  test('does not mutate its input', () => {
    const input = items('a', 'b', 'c');
    shuffleByRank(input, createRandomRank(lcg(7)));
    expect(idsOf(input)).toBe('abc');
  });

  test('produces every order about equally often', () => {
    const random = lcg(42);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 6000; i++) {
      const order = idsOf(shuffleByRank(items('a', 'b', 'c'), createRandomRank(random)));
      counts[order] = (counts[order] ?? 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(6);
    Object.values(counts).forEach(count => {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    });
  });
});

describe('getProgressPercent', () => {
  test.each([
    [30, '120', 25],
    [377, '12:34', 50],
    [2512.5, '1:23:45', 50],
    [0, '120', 0],
    [500, '120', 100],
    [-5, '120', 0],
  ])('%p of %p is %p%%', (progress, duration, expected) => {
    expect(getProgressPercent(progress, duration)).toBeCloseTo(expected);
  });

  test.each([
    [30, 'unknown'],
    [30, '0'],
    [30, ''],
    [30, undefined],
    [undefined, '120'],
    [NaN, '120'],
  ])('%p of %p has no percentage', (progress, duration) => {
    expect(getProgressPercent(progress, duration)).toBeNull();
  });
});
