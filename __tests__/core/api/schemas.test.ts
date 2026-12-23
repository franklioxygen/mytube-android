import {
  DownloadHistorySchema,
  DownloadStatusSchema,
  LoginResponseSchema,
  SettingsSchema,
  SubscriptionListSchema,
  SubscriptionTaskListSchema,
  VideoListSchema,
  VideoSchema,
  PasswordEnabledSchema,
  parseWithSchema,
} from '../../../src/core/api/schemas';

describe('zod schemas at API boundary', () => {
  test('LoginResponseSchema accepts success and failure shapes', () => {
    expect(
      LoginResponseSchema.safeParse({ success: true, role: 'admin' }).success
    ).toBe(true);
    expect(
      LoginResponseSchema.safeParse({
        success: false,
        waitTime: 30,
        message: 'no',
      }).success
    ).toBe(true);
  });

  test('LoginResponseSchema rejects a missing role on success', () => {
    expect(LoginResponseSchema.safeParse({ success: true }).success).toBe(false);
  });

  test('SettingsSchema accepts unknown additive fields', () => {
    const result = SettingsSchema.safeParse({
      theme: 'dark',
      websiteName: 'MyTube',
      brandNewServerField: 'value',
    });
    expect(result.success).toBe(true);
  });

  test('VideoSchema requires id and title', () => {
    expect(VideoSchema.safeParse({ id: 'v1', title: 'A' }).success).toBe(true);
    expect(VideoSchema.safeParse({ title: 'A' }).success).toBe(false);
  });

  test('PasswordEnabledSchema requires enabled boolean', () => {
    expect(PasswordEnabledSchema.safeParse({ enabled: true }).success).toBe(true);
    expect(PasswordEnabledSchema.safeParse({}).success).toBe(false);
  });

  test('parseWithSchema returns parsed data on success', () => {
    const parsed = parseWithSchema(
      VideoSchema,
      { id: 'v1', title: 'T' },
      'test'
    );
    expect(parsed.id).toBe('v1');
  });

  test('parseWithSchema returns raw data on failure (loose by design)', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const parsed = parseWithSchema(
      VideoSchema,
      { totally: 'wrong shape' } as unknown,
      'test'
    );
    expect(parsed).toEqual({ totally: 'wrong shape' });
    warn.mockRestore();
  });

  test('parseWithSchema throws on failure in strict mode', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() =>
      parseWithSchema(
        LoginResponseSchema,
        { success: true } as unknown,
        'verifyAdminPassword',
        { mode: 'throw' }
      )
    ).toThrow();
    warn.mockRestore();
  });

  test('VideoSchema reads unset database columns as missing', () => {
    const video = VideoSchema.parse({
      id: 'v1',
      title: 'A',
      author: null,
      rating: null,
      thumbnailPath: null,
      seriesTitle: null,
    });
    expect(video.author).toBeUndefined();
    expect(video.rating).toBeUndefined();
    expect(video.thumbnailPath).toBeNull();
    expect(video.seriesTitle).toBeNull();
  });

  test('VideoSchema completes subtitles that lack a filename or path', () => {
    const video = VideoSchema.parse({
      id: 'v1',
      title: 'A',
      subtitles: [
        { language: 'en', path: '/videos/a/b.en.vtt' },
        { filename: 'c.vtt', path: null },
      ],
    });
    expect(video.subtitles).toEqual([
      { language: 'en', filename: 'b.en.vtt', path: '/videos/a/b.en.vtt' },
      { language: '', filename: 'c.vtt', path: '/subtitles/c.vtt' },
    ]);
  });
});

describe('download and subscription schemas', () => {
  test('DownloadStatusSchema accepts sparse queue entries', () => {
    const result = DownloadStatusSchema.safeParse({
      activeDownloads: [
        { id: 'd1', title: 'A', timestamp: 1, progress: 40, speed: '1MiB/s' },
      ],
      queuedDownloads: [{ id: 'd2', title: 'B', timestamp: 2, author: null }],
    });
    expect(result.success).toBe(true);
    expect(DownloadStatusSchema.safeParse({}).success).toBe(false);
  });

  test('DownloadHistorySchema accepts unknown statuses and fields', () => {
    const [item] = DownloadHistorySchema.parse([
      {
        id: 'h1',
        title: 'A',
        finishedAt: 1,
        status: 'some_future_status',
        error: null,
        mediaInfo: { version: 1 },
      },
    ]);
    expect(item.status).toBe('some_future_status');
    expect(item.error).toBeUndefined();
    expect(item.mediaInfo).toEqual({ version: 1 });
  });

  test('SubscriptionListSchema accepts a new subscription row', () => {
    const [item] = SubscriptionListSchema.parse([
      {
        id: 's1',
        author: 'A',
        authorUrl: 'https://example.com/a',
        interval: 60,
        lastCheck: null,
        downloadCount: 0,
        createdAt: 1,
        platform: 'YouTube',
        paused: 0,
        playlistId: null,
      },
    ]);
    expect(item.lastCheck).toBeNull();
  });

  test('SubscriptionTaskListSchema keeps the planning error', () => {
    const [task] = SubscriptionTaskListSchema.parse([
      {
        id: 't1',
        author: 'A',
        status: 'paused',
        totalVideos: 0,
        planningError: { version: 1, code: 'X', message: 'No metadata' },
        runtimeState: { phase: 'planning' },
      },
    ]);
    expect(task.planningError?.message).toBe('No metadata');
  });
});

describe('validation failures', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('warns with the endpoint and paths, but no values', () => {
    parseWithSchema(
      VideoListSchema,
      [
        { id: 'v1', title: 'A', rating: 'secret' },
        { id: 'v2', title: 'B', rating: 'secret' },
      ],
      'listWarning'
    );
    expect(warn).toHaveBeenCalledTimes(1);
    const message = warn.mock.calls[0][0] as string;
    expect(message).toContain('listWarning');
    expect(message.split('[].rating')).toHaveLength(2);
    expect(message).not.toContain('secret');
  });

  test('warns in release builds too', () => {
    const globals = globalThis as { __DEV__?: boolean };
    const originalDev = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      parseWithSchema(VideoSchema, { id: 'v1' }, 'releaseWarning');
    } finally {
      globals.__DEV__ = originalDev;
    }
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test('reports a repeated problem once', () => {
    for (let i = 0; i < 3; i += 1) {
      parseWithSchema(VideoSchema, { id: 'v1' }, 'repeatedWarning');
    }
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test('throws when the response is not the expected kind of value', () => {
    expect(() =>
      parseWithSchema(VideoListSchema, '<html></html>', 'wrongKind')
    ).toThrow(expect.objectContaining({ code: 'SERVER' }));
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
