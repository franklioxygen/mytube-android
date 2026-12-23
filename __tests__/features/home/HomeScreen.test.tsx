import React from 'react';
import { BackHandler, Dimensions, StyleSheet } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { HomeScreen } from '../../../src/features/home/screens/HomeScreen';
import { SidebarProvider } from '../../../src/features/home/context/SidebarContext';

const mockGetVideos = jest.fn();
const mockGetCollections = jest.fn();
const mockNavigate = jest.fn();
let mockRole = 'admin';

jest.mock('../../../src/core/repositories', () => ({
  VideoRepository: { getVideos: () => mockGetVideos() },
  CollectionRepository: { getCollections: () => mockGetCollections() },
  videoQueryKeys: { all: ['videos'] },
  collectionQueryKeys: { all: ['collections'] },
}));
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: mockRole }),
}));
jest.mock('../../../src/core/utils/mediaUrl', () => ({ getThumbnailUrl: () => null }));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const video = { id: 'v1', title: 'First video', author: 'Ann', tags: ['music'] };

let client: QueryClient;
let backHandlers: (() => boolean | null | undefined)[];

function renderHome() {
  render(
    <QueryClientProvider client={client}>
      <SidebarProvider>
        <HomeScreen onVideoPress={jest.fn()} />
      </SidebarProvider>
    </QueryClientProvider>
  );
}

describe('HomeScreen', () => {
  beforeEach(() => {
    // findBy and waitFor then count fake time, not the speed of the machine.
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRole = 'admin';
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    mockGetVideos.mockResolvedValue([video]);
    mockGetCollections.mockResolvedValue([]);
    backHandlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      backHandlers.push(handler);
      return {
        remove: () => {
          backHandlers = backHandlers.filter(h => h !== handler);
        },
      };
    });
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('an empty library says so', async () => {
    mockGetVideos.mockResolvedValue([]);
    renderHome();
    expect(await screen.findByText('No videos found.')).toBeTruthy();
  });

  test('grid cards take a share of the row, which can be narrower than the window', async () => {
    const original = Dimensions.get('window');
    const resize = (width: number, height: number) =>
      act(async () => Dimensions.set({ window: { ...original, width, height } }));
    const cardWidth = () => {
      const card = screen.getByTestId('video-card-v1');
      return StyleSheet.flatten(card.props.style).width;
    };
    try {
      await resize(400, 800);
      renderHome();
      await screen.findByText('First video');
      expect(cardWidth()).toBeUndefined();
      await resize(800, 400);
      expect(cardWidth()).toBe('50%');
    } finally {
      await resize(original.width, original.height);
    }
  });

  test('cards show the age and view count in words that fit the number', async () => {
    const hoursAgo = (hours: number) => Date.now() - hours * 60 * 60 * 1000 - 1000;
    mockGetVideos.mockResolvedValue([
      { ...video, addedAt: hoursAgo(1), viewCount: 1 },
      { ...video, id: 'v2', addedAt: hoursAgo(3), viewCount: 1200 },
    ]);
    renderHome();
    expect(await screen.findByText('1 hour ago 1 view')).toBeTruthy();
    expect(
      screen.getByText(`3 hours ago ${(1200).toLocaleString()} views`)
    ).toBeTruthy();
  });

  test('sorts by video date, which downloaders write as YYYYMMDD', async () => {
    mockGetVideos.mockResolvedValue([
      { ...video, id: 'v1', title: 'Clip middle', date: '20240131' },
      { ...video, id: 'v2', title: 'Clip oldest', date: '20231105' },
      { ...video, id: 'v3', title: 'Clip newest', date: '2024-02-01' },
      { ...video, id: 'v4', title: 'Clip undated' },
    ]);
    renderHome();
    await screen.findByText('Clip middle');
    const sortBy = (label: string) => {
      fireEvent.press(screen.getByLabelText('Sort'));
      fireEvent.press(screen.getByText(label));
      return screen.getAllByText(/^Clip /).map(title => title.props.children);
    };

    expect(sortBy('Video Create Date (Newest)')).toEqual([
      'Clip newest', 'Clip middle', 'Clip oldest', 'Clip undated',
    ]);
    expect(sortBy('Video Create Date (Oldest)')).toEqual([
      'Clip undated', 'Clip oldest', 'Clip middle', 'Clip newest',
    ]);
  });

  test('a failed history request is an error that can be retried', async () => {
    mockGetVideos.mockRejectedValue(new Error('Server down'));
    renderHome();
    fireEvent.press(screen.getByLabelText('HISTORY'));
    expect(await screen.findByText('Server down')).toBeTruthy();
    expect(screen.queryByText('No history yet.')).toBeNull();

    mockGetVideos.mockResolvedValue([video]);
    fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('No history yet.')).toBeTruthy();
  });

  test('a failed collections request is an error that can be retried', async () => {
    mockGetCollections.mockRejectedValue(new Error('Server down'));
    renderHome();
    fireEvent.press(screen.getByLabelText('COLLECTIONS'));
    expect(await screen.findByText('Server down')).toBeTruthy();
    expect(screen.queryByText('No collections yet.')).toBeNull();

    mockGetCollections.mockResolvedValue([]);
    fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('No collections yet.')).toBeTruthy();
  });

  test('back closes the sidebar, and is only handled while it is open', async () => {
    renderHome();
    await screen.findByText('First video');
    expect(backHandlers).toHaveLength(0);

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(backHandlers).toHaveLength(1);

    let handled: boolean | null | undefined;
    act(() => {
      handled = backHandlers[0]();
    });
    expect(handled).toBe(true);
    expect(backHandlers).toHaveLength(0);
    // Mounted until the closing animation ends.
    expect(screen.getByLabelText('Close sidebar')).toBeTruthy();
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(screen.queryByLabelText('Close sidebar')).toBeNull();
  });

  test('the sidebar offers tag and author filters only on the videos tab', async () => {
    renderHome();
    await screen.findByText('First video');
    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(screen.getByText('music')).toBeTruthy();
    expect(screen.getByLabelText('Authors')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('HISTORY'));
    expect(screen.getByLabelText('Collections')).toBeTruthy();
    expect(screen.queryByText('music')).toBeNull();
    expect(screen.queryByLabelText('Authors')).toBeNull();
  });

  test('the sidebar and the lists leave hidden videos out for a visitor', async () => {
    const hidden = {
      id: 'v2', title: 'Secret video', author: 'Bob', tags: ['private'], visibility: 0,
    };
    mockGetVideos.mockResolvedValue([video, hidden]);
    mockGetCollections.mockResolvedValue([{ id: 'c1', name: 'Mix', videos: ['v1', 'v2'] }]);
    mockRole = 'visitor';
    renderHome();
    await screen.findByText('First video');
    expect(screen.queryByText('Secret video')).toBeNull();

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(await screen.findByText('Mix')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('music')).toBeTruthy();
    expect(screen.queryByText('private')).toBeNull();
    expect(screen.getByLabelText('Ann')).toBeTruthy();
    expect(screen.queryByLabelText('Bob')).toBeNull();

    fireEvent.press(screen.getByLabelText('COLLECTIONS'));
    expect(await screen.findByText('1 video')).toBeTruthy();
  });

  test('sidebar sections tell loading, failed and empty apart', async () => {
    mockGetVideos.mockReturnValue(new Promise(() => {}));
    mockGetCollections.mockRejectedValueOnce(new Error('Server down'));
    renderHome();
    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(screen.getAllByText('Loading…')).toHaveLength(3);
    expect(screen.queryByText(/^No /)).toBeNull();

    fireEvent.press(await screen.findByText('Failed to load. Tap to retry.'));
    expect(await screen.findByText('No collections')).toBeTruthy();
    expect(screen.getAllByText('Loading…')).toHaveLength(2);
  });

  test('sorting is not offered for collections', async () => {
    renderHome();
    await screen.findByText('First video');
    const isDisabled = () =>
      screen.getByLabelText('Sort').props.accessibilityState.disabled;
    expect(isDisabled()).toBe(false);
    fireEvent.press(screen.getByLabelText('COLLECTIONS'));
    expect(isDisabled()).toBe(true);
    fireEvent.press(screen.getByLabelText('Sort'));
    expect(screen.queryByLabelText('Close sort menu')).toBeNull();
  });

  test('tabs expose their name and selection to screen readers', async () => {
    renderHome();
    await screen.findByText('First video');
    expect(screen.getByRole('tab', { name: 'ALL VIDEOS', selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'HISTORY', selected: false })).toBeTruthy();
  });

  test('a sidebar collection opens it and closes the sidebar', async () => {
    mockGetCollections.mockResolvedValue([{ id: 'c1', name: 'Mix', videos: ['v1'] }]);
    renderHome();
    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    fireEvent.press(await screen.findByText('Mix'));
    expect(mockNavigate).toHaveBeenCalledWith('CollectionDetail', { collectionId: 'c1' });
    expect(backHandlers).toHaveLength(0);
  });

  test('sidebar filters narrow the list, and choosing the active one again clears it', async () => {
    mockGetVideos.mockResolvedValue([
      video,
      { id: 'v2', title: 'Second video', author: 'Bob', tags: ['news'] },
    ]);
    renderHome();
    await screen.findByText('First video');

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    fireEvent.press(screen.getByText('news'));
    expect(screen.queryByText('First video')).toBeNull();
    expect(screen.getByText('Second video')).toBeTruthy();
    expect(screen.getByText('Tag: news')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    fireEvent.press(screen.getByLabelText('Ann'));
    expect(screen.getByText('Author: Ann')).toBeTruthy();
    expect(screen.getByText('First video')).toBeTruthy();
    expect(screen.queryByText('Second video')).toBeNull();

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    fireEvent.press(screen.getByLabelText('Ann'));
    expect(screen.queryByText('Author: Ann')).toBeNull();
    expect(screen.getByText('Second video')).toBeTruthy();
  });

  test.each([
    ['Date Added (Newest)', ['C', 'B', 'A']],
    ['Date Added (Oldest)', ['A', 'B', 'C']],
    ['Views (High to Low)', ['B', 'A', 'C']],
    ['Views (Low to High)', ['C', 'A', 'B']],
    ['Name (A-Z)', ['A', 'B', 'C']],
    ['Video Create Date (Newest)', ['A', 'C', 'B']],
    ['Video Create Date (Oldest)', ['B', 'C', 'A']],
  ])('sorts by %s', async (label, order) => {
    mockGetVideos.mockResolvedValue([
      { id: 'b', title: 'Clip B', addedAt: 2000, viewCount: 9, date: '2020-01-01' },
      { id: 'a', title: 'Clip A', createdAt: 1000, viewCount: 5, date: '2024-01-01' },
      { id: 'c', title: 'Clip C', addedAt: 3000, date: '2022-01-01' },
    ]);
    renderHome();
    await screen.findByText('Clip A');
    fireEvent.press(screen.getByLabelText('Sort'));
    fireEvent.press(screen.getByText(label));
    expect(screen.getAllByText(/^Clip /).map(node => node.props.children)).toEqual(
      order.map(name => `Clip ${name}`)
    );
  });
});
