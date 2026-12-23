import React from 'react';
import { AppState, Dimensions, Linking, Share, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18n } from '../../../src/app/i18n';
import { AppThemeProvider } from '../../../src/app/theme';
import { palettes } from '../../../src/app/theme/colors';
import { VideoDetailScreen } from '../../../src/features/player/screens/VideoDetailScreen';
import { setRuntimeApiBaseUrl } from '../../../src/core/api/runtimeBaseUrl';
import { AddToCollectionDialog } from '../../../src/features/player/components/AddToCollectionDialog';
import { getResumeSeconds } from '../../../src/features/player/utils/playback';
import type { Collection, Video } from '../../../src/types';

const mockSeek = jest.fn();
const mockPresent = jest.fn();
const mockDismiss = jest.fn();
let mockMounts = 0;
jest.mock('react-native-video', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  function MockVideo({ ref, ...props }: { ref: React.Ref<unknown> }) {
    ReactActual.useImperativeHandle(ref, () => ({
      seek: mockSeek,
      presentFullscreenPlayer: mockPresent,
      dismissFullscreenPlayer: mockDismiss,
    }));
    ReactActual.useEffect(() => { mockMounts += 1; }, []);
    return <View testID="video" {...props} />;
  }
  return {
    __esModule: true,
    default: MockVideo,
    TextTrackType: { VTT: 'text/vtt', SUBRIP: 'application/x-subrip' },
    SelectedTrackType: { INDEX: 'index', DISABLED: 'disabled' },
  };
});
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 400, height: 800 },
    insets: { top: 24, bottom: 48, left: 0, right: 0 },
  },
}));

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
let mockRole = 'admin';
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: mockRole, loginRequired: true }),
}));
const mockSnackbar = { show: jest.fn(), showError: jest.fn() };
jest.mock('../../../src/app/providers', () => ({ useSnackbar: () => mockSnackbar }));

const mockApi = {
  getVideos: jest.fn(),
  getVideo: jest.fn(),
  getVideoComments: jest.fn(),
  getAuthorChannelUrl: jest.fn(),
  postVideoView: jest.fn(),
  putVideoProgress: jest.fn(),
  postVideoRate: jest.fn(),
  putVideo: jest.fn(),
  deleteVideo: jest.fn(),
};
jest.mock('../../../src/core/api/endpoints/videos', () =>
  Object.fromEntries(
    [
      'getVideos', 'getVideo', 'getVideoComments', 'getAuthorChannelUrl', 'postVideoView',
      'putVideoProgress', 'postVideoRate', 'putVideo', 'deleteVideo',
    ].map(name => [
      name,
      (...args: unknown[]) => mockApi[name as keyof typeof mockApi](...args),
    ])
  )
);
jest.mock('../../../src/core/api/endpoints/cloud', () => ({ getCloudSignedUrl: jest.fn() }));

let mockSettings: Record<string, unknown> = {};
let mockVideos: Video[] = [];
let mockCollections: Collection[] = [];
jest.mock('../../../src/core/api/endpoints/settings', () => ({
  getSettings: () => Promise.resolve(mockSettings),
}));
jest.mock('../../../src/core/api/endpoints/collections', () => ({
  getCollections: () => Promise.resolve(mockCollections),
}));

const makeVideo = (id: string, extra: Partial<Video> = {}): Video => ({
  id,
  title: `Title ${id}`,
  author: 'Ann',
  videoPath: `/videos/${id}.mp4`,
  duration: '100',
  ...extra,
});

const onVideoPress = jest.fn();
const onAuthorPress = jest.fn();
let client: QueryClient;
let appStateListener: (state: string) => void;

type Props = Partial<React.ComponentProps<typeof VideoDetailScreen>>;
const element = (props: Props = {}) => (
  <QueryClientProvider client={client}>
    <VideoDetailScreen
      videoId="a"
      onBack={jest.fn()}
      onAuthorPress={onAuthorPress}
      onVideoPress={onVideoPress}
      {...props}
    />
  </QueryClientProvider>
);
const settle = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
async function renderScreen(props?: Props) {
  render(element(props));
  await settle(10);
}
const player = () => screen.getByTestId('video');
const emit = (name: string, payload?: unknown) =>
  act(async () => { player().props[name](payload); });
const startPlaying = () => emit('onPlaybackStateChanged', { isPlaying: true });
const press = (label: string) =>
  act(async () => { fireEvent.press(screen.getByLabelText(label)); });

beforeEach(() => {
  jest.useFakeTimers();
  setRuntimeApiBaseUrl('http://192.168.1.5:5551/api');
  jest.clearAllMocks();
  mockMounts = 0;
  mockFocused = true;
  mockRole = 'admin';
  mockSettings = {};
  mockVideos = ['a', 'b', 'c'].map(id => makeVideo(id));
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as typeof appStateListener;
    return { remove: jest.fn() } as never;
  });
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
  mockCollections = [];
  mockApi.getVideos.mockImplementation(() => Promise.resolve(mockVideos));
  mockApi.getVideo.mockImplementation((id: string) => Promise.resolve(makeVideo(id)));
  mockApi.getAuthorChannelUrl.mockResolvedValue({ success: false, channelUrl: null });
  mockApi.postVideoView.mockResolvedValue({ success: true });
  mockApi.putVideoProgress.mockResolvedValue({ progress: 0 });
  mockApi.postVideoRate.mockResolvedValue({ success: true });
  mockApi.putVideo.mockResolvedValue({ success: true });
});
afterEach(async () => {
  await jest.advanceTimersByTimeAsync(0);
  client.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('switching videos', () => {
  test('a new video id drops the old video and ignores its late response', async () => {
    const resolvers: Record<string, (v: Video) => void> = {};
    mockApi.getVideo.mockImplementation(
      (id: string) => new Promise(resolve => { resolvers[id] = resolve; })
    );
    await renderScreen();
    screen.rerender(element({ videoId: 'b' }));
    await act(async () => resolvers.b(makeVideo('b')));
    await act(async () => resolvers.a(makeVideo('a')));
    expect(player().props.source.uri).toContain('/videos/b.mp4');
  });

  test('a failed load shows the error with a retry, not the previous video', async () => {
    await renderScreen();
    await startPlaying();
    await emit('onProgress', { currentTime: 12 });
    mockApi.getVideo.mockRejectedValueOnce({ message: 'gone' });
    screen.rerender(element({ videoId: 'b' }));
    await settle();
    expect(screen.getByText('gone')).toBeTruthy();
    expect(screen.queryByTestId('video')).toBeNull();
    // The old position went to the old video.
    expect(mockApi.putVideoProgress.mock.calls).toEqual([['a', 12]]);

    await act(async () => { fireEvent.press(screen.getByText('Retry')); });
    expect(player().props.source.uri).toContain('/videos/b.mp4');
  });
});

describe('playing and pausing', () => {
  test('follows defaultAutoPlay once', async () => {
    mockSettings = { defaultAutoPlay: true };
    await renderScreen();
    expect(player().props.paused).toBe(false);
    await press('Pause');
    act(() => { client.setQueryData(['settings'], { defaultAutoPlay: true, x: 1 }); });
    await settle();
    expect(player().props.paused).toBe(true);
  });

  test('holds playback while covered or in the background, then continues', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    mockFocused = false;
    screen.rerender(element({ playback: { autoPlay: true } }));
    expect(player().props.paused).toBe(true);
    await emit('onPlaybackStateChanged', { isPlaying: false });
    await settle(1000);
    mockFocused = true;
    screen.rerender(element({ playback: { autoPlay: true } }));
    expect(player().props.paused).toBe(false);

    act(() => appStateListener('background'));
    expect(player().props.paused).toBe(true);
    act(() => appStateListener('active'));
    expect(player().props.paused).toBe(false);
  });

  test('adopts a pause made by the native player, but not a stop for buffering', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await settle(300);
    await emit('onPlaybackStateChanged', { isPlaying: false });
    await emit('onBuffer', { isBuffering: true });
    await settle(1000);
    expect(player().props.paused).toBe(false);
    expect(screen.getByLabelText('Buffering')).toBeTruthy();

    await emit('onBuffer', { isBuffering: false });
    await startPlaying();
    await settle(300);
    await emit('onPlaybackStateChanged', { isPlaying: false });
    await settle(300);
    expect(player().props.paused).toBe(true);
  });

  test('uses native controls in fullscreen only', async () => {
    await renderScreen();
    expect(player().props.controls).toBe(false);
    await press('Fullscreen');
    expect(mockPresent).toHaveBeenCalled();
    await emit('onFullscreenPlayerDidPresent');
    expect(player().props.controls).toBe(true);
    await emit('onFullscreenPlayerDidDismiss');
    expect(player().props.controls).toBe(false);
  });

  test('playing again after the end starts from the beginning', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await emit('onEnd');
    expect(player().props.paused).toBe(true);
    expect(mockSeek).not.toHaveBeenCalled();
    await press('Play');
    expect(mockSeek).toHaveBeenCalledWith(0);
    expect(player().props.paused).toBe(false);
  });
});

describe('auto-play next', () => {
  const playback = { autoPlay: true, autoPlayNext: true, playbackRate: 1.5 };

  test('continues with the following video and keeps the session settings', async () => {
    await renderScreen({ videoId: 'b', playback });
    expect(player().props.rate).toBe(1.5);
    await emit('onEnd');
    expect(onVideoPress).toHaveBeenCalledWith('c', expect.objectContaining(playback));
  });

  test('leaves fullscreen before switching', async () => {
    await renderScreen({ playback });
    await emit('onFullscreenPlayerDidPresent');
    await emit('onEnd');
    expect(mockDismiss).toHaveBeenCalled();
    expect(onVideoPress).not.toHaveBeenCalled();
    await emit('onFullscreenPlayerDidDismiss');
    expect(onVideoPress).toHaveBeenCalledWith('b', expect.anything());
  });
});

describe('progress and views', () => {
  test('resumes natively and never saves position 0 while loading', async () => {
    mockApi.getVideo.mockResolvedValue(makeVideo('a', { progress: 42.5 }));
    await renderScreen();
    const source = player().props.source;
    expect(source.startPosition).toBe(42500);
    await emit('onProgress', { currentTime: 0 });
    await settle(20000);
    await emit('onProgress', { currentTime: 0 });
    expect(mockApi.putVideoProgress).not.toHaveBeenCalled();
    expect(mockApi.postVideoView).not.toHaveBeenCalled();
    expect(player().props.source).toBe(source);
  });

  test('a finished video is saved at its end, from where it starts over', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await emit('onLoad', { duration: 100.4, naturalSize: { height: 720 } });
    await startPlaying();
    await emit('onProgress', { currentTime: 95 });
    await emit('onEnd');
    expect(mockApi.putVideoProgress.mock.calls).toEqual([['a', 99]]);
    expect(getResumeSeconds(makeVideo('a', { progress: 99 }))).toBe(0);
  });

  test('counts one view per visit and saves when paused', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await emit('onProgress', { currentTime: 7 });
    await press('Pause');
    expect(mockApi.putVideoProgress.mock.calls).toEqual([['a', 7]]);
    await emit('onPlaybackStateChanged', { isPlaying: false });
    await settle(20000);
    await press('Forward 10 seconds');
    await press('Play');
    await startPlaying();
    expect(mockApi.postVideoView).toHaveBeenCalledTimes(1);
  });

  test('visitors write nothing', async () => {
    mockRole = 'visitor';
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await emit('onProgress', { currentTime: 7 });
    await emit('onEnd');
    expect(mockApi.putVideoProgress).not.toHaveBeenCalled();
    expect(mockApi.postVideoView).not.toHaveBeenCalled();
  });

  test('progress events update the slider without re-rendering the player', async () => {
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await settle(300);
    const { onProgress } = player().props;
    await emit('onProgress', { currentTime: 65 });
    expect(screen.getByText('1:05')).toBeTruthy();
    // A re-render of the screen would have created a new handler.
    expect(player().props.onProgress).toBe(onProgress);
  });

  test('nothing inside the progress track can become the touch target', async () => {
    await renderScreen();
    const track = screen.getByTestId('progress-track');
    const children = track.children as { props: { pointerEvents?: string } }[];
    expect(children.map(child => child.props.pointerEvents)).toEqual(['none', 'none', 'none']);
  });
});

test('turning a tablet keeps the player, and with it the position', async () => {
  const original = Dimensions.get('window');
  const turn = (width: number, height: number) =>
    act(async () => Dimensions.set({ window: { ...original, width, height } }));
  try {
    await turn(800, 1280);
    await renderScreen({ playback: { autoPlay: true } });
    await startPlaying();
    await turn(1280, 800);
    await turn(800, 1280);
    expect(mockMounts).toBe(1);
  } finally {
    await turn(original.width, original.height);
  }
});

test('a playback error offers a retry that recreates the player at the same position', async () => {
  await renderScreen({ playback: { autoPlay: true } });
  await startPlaying();
  await emit('onProgress', { currentTime: 30 });
  await emit('onError', { error: { errorString: 'BAD_HTTP_STATUS' } });
  expect(screen.getByText('This video could not be played.')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('Retry')); });
  expect(mockApi.getVideo).toHaveBeenCalledTimes(2);
  expect(mockMounts).toBe(2);
  expect(player().props.source.startPosition).toBe(30000);
  expect(player().props.paused).toBe(false);
  expect(screen.queryByText('This video could not be played.')).toBeNull();
});

describe('links', () => {
  test('shares the source URL, never the playback URL', async () => {
    mockApi.getVideo.mockResolvedValue(makeVideo('a', { sourceUrl: 'https://y.t/1' }));
    await renderScreen();
    await press('Share source URL');
    await press('Share');
    expect(Share.share).toHaveBeenNthCalledWith(1, { message: 'https://y.t/1' });
    expect(Share.share).toHaveBeenNthCalledWith(2, {
      title: 'Title a',
      message: 'https://y.t/1',
    });
  });

  test('without a usable source URL nothing internal leaks', async () => {
    mockApi.getVideo.mockResolvedValue(makeVideo('a', { sourceUrl: 'intent://x' }));
    await renderScreen();
    expect(screen.queryByText('Original Link')).toBeNull();
    await press('Share source URL');
    expect(mockSnackbar.showError).toHaveBeenCalledWith('No source URL available.');
    await press('Share');
    expect(Share.share).toHaveBeenCalledWith({ title: 'Title a', message: 'Title a' });
  });

  test('opens the channel without canOpenURL and keeps the in-app author page', async () => {
    const canOpen = jest.spyOn(Linking, 'canOpenURL');
    mockApi.getVideo.mockResolvedValue(makeVideo('a', { sourceUrl: 'https://y.t/1' }));
    mockApi.getAuthorChannelUrl.mockResolvedValue({
      success: true,
      channelUrl: 'https://y.t/@ann',
    });
    await renderScreen();
    fireEvent.press(screen.getAllByText('Ann')[0]);
    expect(onAuthorPress).toHaveBeenCalledWith('Ann');

    jest.mocked(Linking.openURL).mockRejectedValueOnce(new Error('no browser'));
    await act(async () => { fireEvent.press(screen.getByText('Author Channel')); });
    expect(Linking.openURL).toHaveBeenCalledWith('https://y.t/@ann');
    expect(canOpen).not.toHaveBeenCalled();
    expect(mockSnackbar.showError).toHaveBeenCalledWith('Could not open author channel URL.');
  });
});

test('failed rating is reverted and reported', async () => {
  mockApi.getVideo.mockResolvedValue(makeVideo('a', { rating: 2 }));
  mockApi.postVideoRate.mockRejectedValue({ message: 'nope' });
  await renderScreen();
  await press('Rate 5 stars');
  expect(mockSnackbar.showError).toHaveBeenCalledWith('nope');
  expect(screen.getByLabelText('Rate 2 stars').props.accessibilityState.selected).toBe(true);
});

test('failed comments are reported', async () => {
  mockApi.getVideoComments.mockRejectedValue(new Error('x'));
  await renderScreen();
  await act(async () => { fireEvent.press(screen.getByText('Show Comments')); });
  expect(mockSnackbar.showError).toHaveBeenCalledWith('Failed to load comments.');
  expect(screen.getByText('Show Comments')).toBeTruthy();
});

test('in light mode the page is light and the player controls stay the same', async () => {
  const { light, dark } = palettes;
  render(<AppThemeProvider mode="light">{element()}</AppThemeProvider>);
  await settle(10);
  const colorOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;
  expect(colorOf('Latest Comments')).toBe(light.text);
  expect(colorOf('1×')).toBe(dark.onVideo);
  expect(StyleSheet.flatten(player().props.style).backgroundColor).toBe(dark.videoBackground);
});

test('messages of the rating and tags writers follow a language change', async () => {
  mockApi.postVideoRate.mockRejectedValue({});
  await renderScreen();
  await act(async () => { await i18n.changeLanguage('es'); });
  try {
    await press('Valorar con 5 estrellas');
    expect(mockSnackbar.showError).toHaveBeenCalledWith('No se pudo guardar la valoración');
  } finally {
    await act(async () => { await i18n.changeLanguage('en'); });
  }
});

test('saving a tag reloads neither the video nor the comments', async () => {
  mockApi.getVideoComments.mockResolvedValue([{ id: 'c1', author: 'Bo', content: 'Nice' }]);
  mockSettings = { tags: ['music'] };
  await renderScreen();
  await act(async () => { fireEvent.press(screen.getByText('Show Comments')); });
  expect(screen.getByText('Nice')).toBeTruthy();
  await press('Edit tags');
  await act(async () => { fireEvent.press(screen.getByText('music')); });
  await settle();
  expect(mockApi.putVideo).toHaveBeenCalledWith('a', { tags: ['music'] });
  expect(mockSnackbar.show).toHaveBeenCalledWith('Tags updated.');
  expect(mockApi.getVideos).toHaveBeenCalledTimes(2);
  expect(mockApi.getVideo).toHaveBeenCalledTimes(1);
  expect(mockApi.getVideoComments).toHaveBeenCalledTimes(1);
});

test('the tags sheet stays above the navigation bar and keeps unsaved input', async () => {
  await renderScreen();
  await press('Edit tags');
  const sheet = StyleSheet.flatten(screen.getByTestId('tags-sheet').props.style);
  expect(sheet).toMatchObject({ padding: 20, paddingBottom: 68 });
  fireEvent.changeText(screen.getByPlaceholderText('Add a tag…'), 'dra');
  await press('Close');
  expect(screen.queryByTestId('tags-sheet')).toBeNull();
  await press('Edit tags');
  expect(screen.getByPlaceholderText('Add a tag…').props.value).toBe('dra');
});

test('deleting leaves the screen without saving the position of the deleted video', async () => {
  mockApi.deleteVideo.mockResolvedValue({ success: true });
  client.setQueryData(['collections'], []);
  const onBack = jest.fn();
  await renderScreen({ onBack, playback: { autoPlay: true } });
  await startPlaying();
  await emit('onProgress', { currentTime: 12 });
  await press('Delete');
  await act(async () => { fireEvent.press(screen.getByText('Delete')); });
  await settle();
  expect(mockApi.deleteVideo).toHaveBeenCalledWith('a');
  expect(client.getQueryState(['collections'])?.isInvalidated).toBe(true);
  expect(onBack).toHaveBeenCalledTimes(1);
  screen.unmount();
  expect(mockApi.putVideoProgress).not.toHaveBeenCalled();
});

test('a failed delete is reported and keeps the dialog open', async () => {
  mockApi.deleteVideo.mockRejectedValue({ message: 'locked' });
  const onBack = jest.fn();
  await renderScreen({ onBack });
  await press('Delete');
  await act(async () => { fireEvent.press(screen.getByText('Delete')); });
  await settle();
  expect(mockSnackbar.showError).toHaveBeenCalledWith('locked');
  expect(screen.getByText('Delete video?')).toBeTruthy();
  expect(onBack).not.toHaveBeenCalled();
});

test.each([
  ['visitor', '1 video'],
  ['admin', '2 videos'],
])('collection counts for a %s: %s', async (role, count) => {
  mockRole = role;
  mockVideos = [makeVideo('a'), makeVideo('b', { visibility: 0 })];
  mockCollections = [{ id: 'k', name: 'Mix', videos: ['a', 'b'] } as Collection];
  render(
    <QueryClientProvider client={client}>
      <AddToCollectionDialog visible onClose={jest.fn()} videoId="a" />
    </QueryClientProvider>
  );
  await settle(10);
  expect(screen.getByText(count)).toBeTruthy();
});

test('an unparseable addedAt does not crash the screen', async () => {
  mockApi.getVideo.mockResolvedValue(makeVideo('a', { addedAt: 'garbage' }));
  await renderScreen();
  expect(player()).toBeTruthy();
});

test.each([
  ['visitor', false],
  ['admin', true],
])('Up Next shows hidden videos to a %s: %s', async (role, shown) => {
  mockRole = role;
  mockVideos = [makeVideo('a'), makeVideo('b', { visibility: 0 }), makeVideo('c')];
  await renderScreen();
  expect(screen.getByText('Title c')).toBeTruthy();
  expect(screen.queryByText('Title b') != null).toBe(shown);
});
