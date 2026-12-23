import {
  __getInFlightRequestCount,
  __resetInFlightRequestsForTests,
  buildInFlightKey,
  withInFlightKey,
} from '../../../src/core/api/inFlight';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('inFlight guard', () => {
  beforeEach(() => {
    __resetInFlightRequestsForTests();
  });

  test('deduplicates concurrent requests for the same key', async () => {
    const gate = createDeferred<number>();
    const key = buildInFlightKey('post', '/videos/abc/view');
    let callCount = 0;

    const p1 = withInFlightKey(key, async () => {
      callCount += 1;
      return gate.promise;
    });
    const p2 = withInFlightKey(key, async () => {
      callCount += 1;
      return 999;
    });

    await Promise.resolve();
    expect(callCount).toBe(1);
    expect(__getInFlightRequestCount()).toBe(1);

    gate.resolve(42);
    await expect(p1).resolves.toBe(42);
    await expect(p2).resolves.toBe(42);
    expect(__getInFlightRequestCount()).toBe(0);
  });

  test('runs requests independently for different keys', async () => {
    const keyA = buildInFlightKey('POST', '/collections');
    const keyB = buildInFlightKey('PUT', '/collections/1');

    const [a, b] = await Promise.all([
      withInFlightKey(keyA, async () => 'a'),
      withInFlightKey(keyB, async () => 'b'),
    ]);

    expect(a).toBe('a');
    expect(b).toBe('b');
    expect(__getInFlightRequestCount()).toBe(0);
  });

  test('queues different payloads in order and shares only the latest', async () => {
    const gate = createDeferred<void>();
    const started: string[] = [];
    const send = (payload: string) =>
      withInFlightKey(
        'PUT /videos/1/rate',
        async () => {
          started.push(payload);
          await gate.promise;
          return payload;
        },
        payload
      );

    const results = [send('3'), send('5'), send('5'), send('3')];
    await Promise.resolve();
    expect(started).toEqual(['3']);

    gate.resolve(undefined);
    await expect(Promise.all(results)).resolves.toEqual(['3', '5', '5', '3']);
    expect(started).toEqual(['3', '5', '3']);
    expect(__getInFlightRequestCount()).toBe(0);
  });

  test('a failed request rejects only its own callers, then runs the next', async () => {
    const first = withInFlightKey('k', () => Promise.reject(new Error('no')), 'a');
    const second = withInFlightKey('k', async () => 'ok', 'b');

    await expect(first).rejects.toThrow('no');
    await expect(second).resolves.toBe('ok');
    expect(__getInFlightRequestCount()).toBe(0);
  });

  test('a handled failure leaves no unhandled rejection', async () => {
    const nodeProcess = (globalThis as any).process;
    const unhandled = jest.fn();
    nodeProcess.on('unhandledRejection', unhandled);
    try {
      await withInFlightKey('k', () => Promise.reject(new Error('no'))).catch(
        () => undefined
      );
      // Node reports unhandled rejections once the microtasks are done, which is
      // before the next immediate.
      await new Promise<void>(resolve => setImmediate(() => resolve()));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      nodeProcess.off('unhandledRejection', unhandled);
    }
  });
});
