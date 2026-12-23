import React from 'react';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { CollectionsScreen } from '../../../src/features/collections/screens/CollectionsScreen';

const mockRepo = {
  getCollections: jest.fn(),
  createCollection: jest.fn(),
  updateCollection: jest.fn(),
  deleteCollection: jest.fn(),
};
const mockGetVideos = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  CollectionRepository: {
    getCollections: () => mockRepo.getCollections(),
    createCollection: (...args: unknown[]) => mockRepo.createCollection(...args),
    updateCollection: (...args: unknown[]) => mockRepo.updateCollection(...args),
    deleteCollection: (...args: unknown[]) => mockRepo.deleteCollection(...args),
  },
  VideoRepository: { getVideos: () => mockGetVideos() },
  collectionQueryKeys: { all: ['collections'] },
  videoQueryKeys: { all: ['videos'] },
}));
let mockRole: string | null = 'admin';
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: mockRole, loginRequired: true }),
}));
const mockSnackbar = { show: jest.fn(), showError: jest.fn() };
jest.mock('../../../src/app/providers', () => ({ useSnackbar: () => mockSnackbar }));

// No garbage-collection timers: they would keep Jest from exiting.
const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
let client: QueryClient;

async function flush() {
  // React Query notifies on a timer. The timers are fake, so a slow machine cannot
  // make this return too early.
  await act(() => jest.advanceTimersByTimeAsync(10));
}

async function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <CollectionsScreen />
    </QueryClientProvider>
  );
  await flush();
}

describe('CollectionsScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRole = 'admin';
    client = createClient();
    mockRepo.getCollections.mockResolvedValue([
      { id: 'c1', name: 'One', videos: ['v1', 'v2'] },
      { id: 'c2', name: 'Two', videos: [] },
    ]);
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
  });

  test('reopening the create dialog clears the previous error', async () => {
    mockRepo.createCollection.mockRejectedValue({ message: 'name taken' });
    await renderScreen();
    fireEvent.press(screen.getByText('+ Add collection'));
    fireEvent.changeText(screen.getByPlaceholderText('Collection name'), 'One');
    fireEvent.press(screen.getByText('Create'));
    await flush();
    expect(screen.getByText('name taken')).toBeTruthy();

    fireEvent.press(screen.getByText('Cancel'));
    fireEvent.press(screen.getByText('+ Add collection'));
    await flush();
    expect(screen.getByText('New collection')).toBeTruthy();
    expect(screen.queryByText('name taken')).toBeNull();
  });

  test('only the renamed row shows Saving', async () => {
    mockRepo.updateCollection.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    fireEvent.press(screen.getAllByText('Edit')[0]);
    fireEvent.press(screen.getByText('Save'));
    await flush();
    // The row and the dialog button; the other row keeps its label.
    expect(screen.getAllByText('Saving…')).toHaveLength(2);
    expect(screen.getAllByText('Edit')).toHaveLength(1);
  });

  test('renames with the trimmed name, and keeps the dialog open on failure', async () => {
    mockRepo.updateCollection.mockRejectedValueOnce({ message: 'locked' });
    await renderScreen();
    fireEvent.press(screen.getAllByText('Edit')[0]);
    fireEvent.changeText(screen.getByDisplayValue('One'), '  Uno ');
    fireEvent.press(screen.getByText('Save'));
    await flush();
    expect(mockRepo.updateCollection).toHaveBeenCalledWith('c1', { name: 'Uno' });
    expect(mockSnackbar.showError).toHaveBeenCalledWith('locked');
    expect(screen.getByText('Save')).toBeTruthy();

    mockRepo.updateCollection.mockResolvedValueOnce({});
    fireEvent.press(screen.getByText('Save'));
    await flush();
    expect(screen.queryByText('Save')).toBeNull();
    expect(mockRepo.getCollections).toHaveBeenCalledTimes(2);
  });

  describe('delete', () => {
    /** Presses Delete on the first row, then the destructive button of the dialog. */
    async function confirmDelete() {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderScreen();
      fireEvent.press(screen.getAllByText('Delete')[0]);
      expect(mockRepo.deleteCollection).not.toHaveBeenCalled();
      const confirm = alert.mock.calls[0][2]?.find(button => button.style === 'destructive');
      alert.mockRestore();
      act(() => confirm?.onPress?.());
      await flush();
    }

    test('asks first, keeps the videos and reloads the list', async () => {
      mockRepo.deleteCollection.mockResolvedValue({ success: true });
      await confirmDelete();
      expect(mockRepo.deleteCollection).toHaveBeenCalledWith('c1', false);
      expect(mockRepo.getCollections).toHaveBeenCalledTimes(2);
      expect(mockSnackbar.showError).not.toHaveBeenCalled();
    });

    test('treats an already deleted collection as done', async () => {
      mockRepo.deleteCollection.mockRejectedValue({ code: 'NOT_FOUND', message: 'gone' });
      await confirmDelete();
      expect(mockSnackbar.showError).not.toHaveBeenCalled();
      expect(mockRepo.getCollections).toHaveBeenCalledTimes(2);
    });

    test('reports any other failure', async () => {
      mockRepo.deleteCollection.mockRejectedValue({ code: 'SERVER', message: 'busy' });
      await confirmDelete();
      expect(mockSnackbar.showError).toHaveBeenCalledWith('busy');
    });
  });

  test('a visitor only sees visible videos counted', async () => {
    mockRole = 'visitor';
    mockGetVideos.mockResolvedValue([
      { id: 'v1', title: 'Shown' },
      { id: 'v2', title: 'Hidden', visibility: 0 },
    ]);
    await renderScreen();
    expect(screen.getByText('1 video')).toBeTruthy();
  });

  test('does not load the video list for an admin, and reports a failed refresh', async () => {
    client.setQueryData(['collections'], [{ id: 'c1', name: 'Cached', videos: ['v1'] }], {
      updatedAt: 1,
    });
    mockRepo.getCollections.mockRejectedValue({ message: 'offline' });
    await renderScreen();
    expect(mockGetVideos).not.toHaveBeenCalled();
    expect(screen.getByText('Cached')).toBeTruthy();
    expect(screen.getByText('Could not refresh: offline')).toBeTruthy();
  });
});
