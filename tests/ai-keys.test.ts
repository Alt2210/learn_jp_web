import { expect, it, vi } from 'vitest';
import {
  AllKeysFailedError,
  classifyFailure,
  geminiKeysFromEnv,
  rotatingGenerator,
  type KeyCall,
} from '../apps/api/src/ai-keys';

const ok =
  (text: string): KeyCall =>
  async () =>
    text;
const fail =
  (error: object): KeyCall =>
  async () => {
    throw Object.assign(new Error((error as any).message ?? 'failed'), error);
  };
const hang: KeyCall = (_prompt, signal) =>
  new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
const options = { retryDelayMs: 0, timeoutMs: 50 };

it('moves to the next key when one runs out of quota, and keeps using the key that works', async () => {
  const first = vi.fn(fail({ status: 429, message: 'RESOURCE_EXHAUSTED' }));
  const second = vi.fn(ok('từ key 2'));
  const generate = rotatingGenerator([first, second, ok('từ key 3')], options);
  expect(await generate('p')).toBe('từ key 2');
  expect(await generate('p')).toBe('từ key 2');
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(2);
});

it('abandons a key that times out and answers from the next one', async () => {
  const generate = rotatingGenerator([hang, ok('nhanh')], options);
  expect(await generate('p')).toBe('nhanh');
});

it('tries cooled-down keys last instead of skipping them, so a reset quota is used again', async () => {
  let time = 0;
  const flaky = vi
    .fn<KeyCall>()
    .mockRejectedValueOnce(Object.assign(new Error('quota'), { status: 429 }))
    .mockResolvedValue('key 1 trở lại');
  const second = vi
    .fn<KeyCall>()
    .mockResolvedValueOnce('key 2')
    .mockRejectedValue(Object.assign(new Error('quota'), { status: 429 }));
  const generate = rotatingGenerator([flaky, second], { ...options, now: () => time });
  expect(await generate('p')).toBe('key 2');
  time = 1000;
  expect(await generate('p')).toBe('key 1 trở lại');
});

it('retries a single key once before giving up', async () => {
  const only = vi.fn<KeyCall>().mockRejectedValueOnce(new Error('503')).mockResolvedValue('lần 2');
  expect(await rotatingGenerator([only], options)('p')).toBe('lần 2');
  expect(only).toHaveBeenCalledTimes(2);
});

it('reports when every key is out of quota and never logs the keys themselves', async () => {
  const log = vi.fn();
  const generate = rotatingGenerator(
    [fail({ status: 429 }), fail({ status: 400, message: 'API key not valid' }), ok('  ')],
    { ...options, log },
  );
  const error = await generate('p').catch((e) => e);
  expect(error).toBeInstanceOf(AllKeysFailedError);
  expect(error.kinds).toEqual(['quota', 'auth', 'other']);
  expect(error.quota).toBe(false);
  expect(log.mock.calls.map(([m]) => m)).toEqual([
    expect.stringContaining('#1 failed (quota)'),
    expect.stringContaining('#2 failed (auth)'),
    expect.stringContaining('#3 failed (other)'),
  ]);
});

it('classifies failures and reads numbered keys from the environment without duplicates', () => {
  expect(classifyFailure({ status: 429 })).toBe('quota');
  expect(classifyFailure({ name: 'AbortError' })).toBe('timeout');
  expect(classifyFailure({ status: 403 })).toBe('auth');
  expect(classifyFailure({ status: 500 })).toBe('other');
  expect(
    geminiKeysFromEnv({
      GEMINI_API_KEY: 'a',
      GEMINI_API_KEY_2: ' b ',
      GEMINI_API_KEY_3: '',
      GEMINI_API_KEY_4: 'd',
      GEMINI_API_KEYS: 'a, c',
    }),
  ).toEqual(['a', 'b', 'd', 'c']);
});
