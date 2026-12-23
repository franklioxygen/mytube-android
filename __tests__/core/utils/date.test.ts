import { parseDateMs } from '../../../src/core/utils/date';

test.each([
  ['20240131', Date.UTC(2024, 0, 31)],
  ['2024-01-31', Date.UTC(2024, 0, 31)],
  ['2024-01-31T10:00:00Z', Date.UTC(2024, 0, 31, 10)],
  ['2024-01-31T10:00:00.500+02:00', Date.UTC(2024, 0, 31, 8, 0, 0, 500)],
  [1706659200000, 1706659200000],
])('parses %p', (date, expected) => {
  expect(parseDateMs(date)).toBe(expected);
});

test.each(['', 'garbage', '20241331', NaN, null, undefined])('%p is not a date', date => {
  expect(parseDateMs(date)).toBeNull();
});
