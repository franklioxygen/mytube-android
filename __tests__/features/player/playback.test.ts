import {
  formatDate,
  getPlayerHeight,
  getResumeSeconds,
  getUpNextVideos,
  isHttpUrl,
} from '../../../src/features/player/utils/playback';

const list = (...ids: string[]) => ids.map(id => ({ id, title: id }));
const ids = (videos: { id: string }[]) => videos.map(v => v.id);

test('up next follows list order and wraps, so it never bounces between two videos', () => {
  const videos = list('a', 'b', 'c', 'd');
  expect(ids(getUpNextVideos(videos, 'a'))).toEqual(['b', 'c', 'd']);
  expect(ids(getUpNextVideos(videos, 'b'))).toEqual(['c', 'd', 'a']);
  expect(ids(getUpNextVideos(videos, 'd'))).toEqual(['a', 'b', 'c']);
  expect(ids(getUpNextVideos(videos, 'gone'))).toEqual(['a', 'b', 'c', 'd']);
  expect(getUpNextVideos(list('a'), 'a')).toEqual([]);
});

test('resumes from saved progress unless the video was finished', () => {
  expect(getResumeSeconds({ progress: 50, duration: '1:40' })).toBe(50);
  expect(getResumeSeconds({ progress: 99, duration: '100' })).toBe(0);
  expect(getResumeSeconds({ progress: 99 })).toBe(99);
  expect(getResumeSeconds({})).toBe(0);
});

test('player height leaves room for the controls in phone landscape', () => {
  expect(getPlayerHeight({ width: 400, height: 700 })).toBe(225);
  expect(getPlayerHeight({ width: 800, height: 280 })).toBe(184);
  expect(getPlayerHeight({ width: 800, height: 150 })).toBe(120);
});

test('only http(s) links are allowed', () => {
  expect(isHttpUrl('https://example.com')).toBe(true);
  expect(isHttpUrl('HTTP://example.com')).toBe(true);
  for (const url of ['tel:123', 'intent://x#Intent;end', 'file:///x', '', undefined]) {
    expect(isHttpUrl(url)).toBe(false);
  }
});

test('unparseable dates give null instead of throwing', () => {
  expect(formatDate('20240131')).toBe('2024-01-31');
  expect(formatDate('2024-01-31T10:00:00Z')).toBe('2024-01-31');
  expect(formatDate('garbage')).toBeNull();
});
