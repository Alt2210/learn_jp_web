/** One API key's call to the model. It should stop work when `signal` aborts. */
export type KeyCall = (prompt: string, signal: AbortSignal) => Promise<string>;

export type FailureKind = 'quota' | 'timeout' | 'auth' | 'other';

export class AllKeysFailedError extends Error {
  constructor(readonly kinds: FailureKind[]) {
    super('Every AI key failed: ' + kinds.join(', '));
  }
  /** True when every attempt hit a rate limit or quota, so retrying soon will not help. */
  get quota() {
    return this.kinds.length > 0 && this.kinds.every((k) => k === 'quota' || k === 'auth');
  }
}

class TimeoutError extends Error {}

export function classifyFailure(error: any): FailureKind {
  if (error instanceof TimeoutError || error?.name === 'AbortError') return 'timeout';
  const status = Number(error?.status ?? error?.code);
  const message = String(error?.message ?? '');
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) return 'quota';
  if (status === 401 || status === 403 || (status === 400 && /API key/i.test(message)))
    return 'auth';
  return 'other';
}

export interface RotationOptions {
  /** Abandon one attempt after this long and move on. */
  timeoutMs?: number;
  /** How long a key that hit its quota is tried last instead of first. */
  quotaCooldownMs?: number;
  /** How long a rejected (invalid or revoked) key is tried last. */
  authCooldownMs?: number;
  /** Pause before calling the same key again when it is the only one. */
  retryDelayMs?: number;
  now?: () => number;
  log?: (message: string) => void;
}

/**
 * Calls the keys in turn until one answers. A key that times out, runs out of quota or fails is
 * left for the next one; keys in cooldown are tried after the healthy ones rather than skipped, so a
 * reset quota is picked up again. The key that last succeeded is tried first next time. With a
 * single key, the call is retried once.
 */
export function rotatingGenerator(calls: KeyCall[], options: RotationOptions = {}) {
  const {
    timeoutMs = 12_000,
    quotaCooldownMs = 60_000,
    authCooldownMs = 60 * 60_000,
    retryDelayMs = 800,
    now = Date.now,
    log = () => {},
  } = options;
  if (!calls.length) throw new Error('At least one key is required.');
  const coolUntil = calls.map(() => 0);
  let preferred = 0;

  const attempt = async (i: number, prompt: string) => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new TimeoutError('AI call timed out'));
      }, timeoutMs);
    });
    try {
      const text = (await Promise.race([calls[i](prompt, controller.signal), timeout])).trim();
      if (!text) throw new Error('AI returned an empty answer');
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  return async (prompt: string): Promise<string> => {
    const t = now();
    const rotation = calls.map((_, n) => (preferred + n) % calls.length);
    const order = [
      ...rotation.filter((i) => coolUntil[i] <= t),
      ...rotation.filter((i) => coolUntil[i] > t),
    ];
    if (order.length === 1) order.push(order[0]);
    const kinds: FailureKind[] = [];
    for (const [n, i] of order.entries()) {
      if (n > 0 && i === order[n - 1]) await new Promise((r) => setTimeout(r, retryDelayMs));
      try {
        const text = await attempt(i, prompt);
        preferred = i;
        coolUntil[i] = 0;
        return text;
      } catch (error) {
        const kind = classifyFailure(error);
        kinds.push(kind);
        if (kind === 'quota') coolUntil[i] = now() + quotaCooldownMs;
        if (kind === 'auth') coolUntil[i] = now() + authCooldownMs;
        // Log the key's position only; the key itself never reaches the logs.
        log(`AI key #${i + 1} failed (${kind}): ${String((error as any)?.message).slice(0, 160)}`);
      }
    }
    throw new AllKeysFailedError(kinds);
  };
}

/** Reads GEMINI_API_KEY, GEMINI_API_KEY_2 … GEMINI_API_KEY_9 and the comma-separated GEMINI_API_KEYS. */
export function geminiKeysFromEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  const numbered = Array.from({ length: 8 }, (_, n) => env['GEMINI_API_KEY_' + (n + 2)]);
  const keys = [env.GEMINI_API_KEY, ...numbered, ...(env.GEMINI_API_KEYS ?? '').split(',')]
    .map((k) => k?.trim())
    .filter((k): k is string => !!k);
  return [...new Set(keys)];
}
