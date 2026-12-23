import {
  PROGRESS_WRITE_INTERVAL_MS as INTERVAL,
  createLatestValueWriter,
  createProgressWriter,
  createViewCounter,
} from '../../../src/features/player/utils/writers';

const settle = () => jest.advanceTimersByTimeAsync(0);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Emits progress events every 250 ms, as the native player does. */
async function play(record: (s: number) => void, from: number, ms: number) {
  for (let t = 250; t <= ms; t += 250) {
    await jest.advanceTimersByTimeAsync(250);
    record(from + t / 1000);
  }
}

describe('createProgressWriter', () => {
  test('writes once per interval, starting one interval after creation', async () => {
    const save = jest.fn(() => Promise.resolve());
    const writer = createProgressWriter(save);
    writer.record(0);
    expect(save).not.toHaveBeenCalled();
    await play(writer.record, 0, 3 * INTERVAL);
    expect(save.mock.calls).toEqual([[10], [20], [30]]);
  });

  test('backs off while writes fail and recovers afterwards', async () => {
    const save = jest.fn(() => Promise.reject(new Error('429')));
    const writer = createProgressWriter(save);
    await play(writer.record, 0, 300 * 1000);
    // Attempts at 10, 30, 70, 150, 230 s.
    expect(save).toHaveBeenCalledTimes(5);

    save.mockImplementation(() => Promise.resolve() as never);
    writer.flush();
    await settle();
    expect(save).toHaveBeenCalledTimes(6);
    expect(save).toHaveBeenLastCalledWith(300);
    await play(writer.record, 300, INTERVAL);
    expect(save).toHaveBeenCalledTimes(7);
  });

  test('flush saves immediately, skips unchanged seconds and queues behind a request', async () => {
    let finish = () => {};
    const save = jest.fn(
      (_seconds: number) => new Promise<void>(resolve => { finish = () => resolve(); })
    );
    const writer = createProgressWriter(save);
    writer.flush();
    expect(save).not.toHaveBeenCalled();

    writer.record(5.1);
    writer.flush();
    writer.record(8);
    writer.flush();
    expect(save.mock.calls).toEqual([[5.1]]);
    finish();
    await settle();
    expect(save.mock.calls).toEqual([[5.1], [8]]);
    finish();
    await settle();

    writer.record(8.6);
    writer.flush();
    expect(save).toHaveBeenCalledTimes(2);
  });

  test('stop discards the pending position', () => {
    const save = jest.fn(() => Promise.resolve());
    const writer = createProgressWriter(save);
    writer.record(5);
    writer.stop();
    writer.flush();
    expect(save).not.toHaveBeenCalled();
  });
});

test('createViewCounter counts once, retrying only after a failure', async () => {
  const post = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({});
  const count = createViewCounter(post);
  count();
  count();
  await settle();
  expect(post).toHaveBeenCalledTimes(1);
  count();
  await settle();
  count();
  expect(post).toHaveBeenCalledTimes(2);
});

describe('createLatestValueWriter', () => {
  function setup(write: jest.Mock) {
    const onChange = jest.fn();
    const onSaved = jest.fn();
    const onError = jest.fn();
    const writer = createLatestValueWriter<string>({
      initial: '', write, onChange, onSaved, onError,
    });
    writer.reset('a');
    return { writer, onChange, onSaved, onError };
  }

  test('sends one request at a time and only the latest queued value', async () => {
    const write = jest.fn(() => new Promise<void>(resolve => setTimeout(() => resolve(), 100)));
    const { writer, onSaved } = setup(write);
    writer.submit('b');
    writer.submit('c');
    writer.submit('d');
    expect(write.mock.calls).toEqual([['b']]);
    await jest.advanceTimersByTimeAsync(200);
    expect(write.mock.calls).toEqual([['b'], ['d']]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test('falls back to the last confirmed value, not an older one', async () => {
    const write = jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('x'));
    const { writer, onChange, onError } = setup(write);
    writer.submit('b');
    writer.submit('c');
    await settle();
    expect(writer.current()).toBe('b');
    expect(onChange).toHaveBeenLastCalledWith('b');
    expect(onError).toHaveBeenCalledTimes(1);
  });

  test('an earlier failure does not undo a newer value', async () => {
    const write = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({});
    const { writer, onError } = setup(write);
    writer.submit('b');
    writer.submit('c');
    await settle();
    expect(writer.current()).toBe('c');
    expect(onError).not.toHaveBeenCalled();
  });
});
