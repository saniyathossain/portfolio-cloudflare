import { CounterStore } from "../../enums/CounterStore";
import type { RateRule } from "../../types/SecurityConfig";
import { clientNetworkOf } from "../support/clientNetwork";

export interface RateDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  /** True for the hit that crossed the limit, so a flood is logged once per window and not once per request. */
  readonly isFirstRefusal: boolean;
}

/** Cloudflare's Workers Rate Limiting binding (optional; `[[ratelimits]]` in wrangler.toml). */
interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface SharedCounters {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
}

/** Isolate-local counters; a plain Map or a BoundedMap. */
export interface MemoryCounters {
  get(key: string): number | undefined;
  set(key: string, value: number): unknown;
}

export interface RateLimiterEnvironment {
  readonly RATE_LIMITER?: unknown;
  readonly CONTACT_KV?: SharedCounters | undefined;
}

export interface RateLimiter {
  /** Counts one hit for `clientIp` in `scope` and says whether it is still within `rule`. */
  consume(scope: string, clientIp: string, rule: RateRule): Promise<RateDecision>;
  /** Reads the count without incrementing: used to refuse a locked-out client before doing any work. */
  peek(scope: string, clientIp: string, rule: RateRule): Promise<RateDecision>;
}

const KV_MINIMUM_TTL_SECONDS = 60;
const ALLOWED: RateDecision = { allowed: true, retryAfterSeconds: 0, isFirstRefusal: false };

interface CountingWindow {
  readonly storageKey: string;
  readonly retryAfterSeconds: number;
}

function isBinding(value: unknown): value is RateLimitBinding {
  return typeof value === "object" && value !== null && typeof (value as RateLimitBinding).limit === "function";
}

/** Infrastructure errors (KV down, daily quota used up) fall back to what this isolate knows. */
async function valueOr<TValue>(fallback: TValue, read: () => Promise<TValue>): Promise<TValue> {
  try {
    return await read();
  } catch {
    return fallback;
  }
}

/**
 * Fixed-window counters per client network. Every rule counts in isolate memory; `shared` rules also count in KV and ask
 * the Workers Rate Limiting binding when it is bound. KV is eventually consistent, so this stops bursts and brute force;
 * volumetric DDoS is handled by Cloudflare before the Worker runs (docs/aidlc/57, 77).
 */
export function createRateLimiter(
  environment: RateLimiterEnvironment,
  memory: MemoryCounters,
  ipv6PrefixGroups: number,
  clock: () => number = () => Date.now(),
): RateLimiter {
  function windowFor(scope: string, clientIp: string, rule: RateRule): CountingWindow {
    const nowSeconds = clock() / 1000;
    const index = Math.floor(nowSeconds / rule.windowSeconds);
    return {
      storageKey: `rl:${scope}:${clientNetworkOf(clientIp, ipv6PrefixGroups)}:${index}`,
      retryAfterSeconds: Math.max(1, Math.ceil((index + 1) * rule.windowSeconds - nowSeconds)),
    };
  }

  const sharedCountersFor = (rule: RateRule): SharedCounters | undefined =>
    rule.store === CounterStore.Shared ? environment.CONTACT_KV : undefined;

  async function readCount(storageKey: string, rule: RateRule): Promise<number> {
    const localCount = memory.get(storageKey) ?? 0;
    const shared = sharedCountersFor(rule);
    if (!shared) return localCount;
    return valueOr(localCount, async () => Math.max(localCount, Number((await shared.get(storageKey)) ?? 0)));
  }

  async function writeCount(storageKey: string, count: number, rule: RateRule): Promise<void> {
    memory.set(storageKey, count);
    const shared = sharedCountersFor(rule);
    // Once a client is over the limit the stored count already refuses it; more writes would only burn the KV quota.
    if (!shared || count > rule.limit + 1) return;
    const expirationTtl = Math.max(rule.windowSeconds, KV_MINIMUM_TTL_SECONDS);
    await valueOr(undefined, () => shared.put(storageKey, String(count), { expirationTtl }));
  }

  async function isRefusedByBinding(scope: string, clientIp: string, rule: RateRule): Promise<boolean> {
    const binding = environment.RATE_LIMITER;
    if (rule.store !== CounterStore.Shared || !isBinding(binding)) return false;
    const key = `${scope}:${clientNetworkOf(clientIp, ipv6PrefixGroups)}`;
    return valueOr(false, async () => !(await binding.limit({ key })).success);
  }

  return {
    async consume(scope, clientIp, rule) {
      if (!clientIp) return ALLOWED;
      const { storageKey, retryAfterSeconds } = windowFor(scope, clientIp, rule);
      const count = (await readCount(storageKey, rule)) + 1;
      const isRefused = count > rule.limit || (await isRefusedByBinding(scope, clientIp, rule));
      // The binding cannot be read back, so its refusal is stored as a full counter: that is what peek() sees.
      await writeCount(storageKey, isRefused ? Math.max(count, rule.limit) : count, rule);
      return isRefused ? { allowed: false, retryAfterSeconds, isFirstRefusal: count <= rule.limit + 1 } : ALLOWED;
    },
    async peek(scope, clientIp, rule) {
      if (!clientIp) return ALLOWED;
      const { storageKey, retryAfterSeconds } = windowFor(scope, clientIp, rule);
      const count = await readCount(storageKey, rule);
      return count < rule.limit ? ALLOWED : { allowed: false, retryAfterSeconds, isFirstRefusal: false };
    },
  };
}
