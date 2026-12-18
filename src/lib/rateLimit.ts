export interface RateLimitResult {
  allowed: boolean;
  reason?: "ip_minute" | "daily_cap";
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const DEFAULT_PER_MINUTE_LIMIT = 5;
const DEFAULT_DAILY_CAP = 200;
const MINUTE_WINDOW_MS = 60_000;
const MAX_MEMORY_BUCKETS = 500;

const memoryIpBuckets = new Map<string, MemoryBucket>();
let memoryDailyBucket: { dayKey: string; count: number; resetAt: number } | null =
  null;

function parsePositiveIntEnv(
  rawValue: string | undefined,
  fallback: number,
): number {
  if (!rawValue) return fallback;
  const parsed = Number.parseInt(rawValue.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getRateLimitConfig() {
  return {
    perMinuteLimit: parsePositiveIntEnv(
      process.env.RATE_LIMIT_PER_MINUTE,
      DEFAULT_PER_MINUTE_LIMIT,
    ),
    dailyCap: parsePositiveIntEnv(
      process.env.RATE_LIMIT_DAILY_CAP,
      DEFAULT_DAILY_CAP,
    ),
    upstashUrl: process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, ""),
    upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  };
}

function getUtcDayInfo(now: number) {
  const date = new Date(now);
  const dayKey = date.toISOString().slice(0, 10);
  const nextMidnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
  );
  const secondsUntilMidnight = Math.max(
    1,
    Math.ceil((nextMidnight - now) / 1000),
  );
  return { dayKey, nextMidnight, secondsUntilMidnight };
}

function pruneExpiredMemoryBuckets(now: number): void {
  if (memoryIpBuckets.size < MAX_MEMORY_BUCKETS) return;
  for (const [key, bucket] of memoryIpBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryIpBuckets.delete(key);
    }
  }
}

function checkMemoryRateLimit(
  clientKey: string,
  perMinuteLimit: number,
  dailyCap: number,
): RateLimitResult {
  const now = Date.now();
  pruneExpiredMemoryBuckets(now);

  const { dayKey, nextMidnight, secondsUntilMidnight } = getUtcDayInfo(now);
  if (!memoryDailyBucket || memoryDailyBucket.dayKey !== dayKey) {
    memoryDailyBucket = { dayKey, count: 0, resetAt: nextMidnight };
  }

  if (memoryDailyBucket.count >= dailyCap) {
    return {
      allowed: false,
      reason: "daily_cap",
      limit: dailyCap,
      remaining: 0,
      retryAfterSeconds: secondsUntilMidnight,
    };
  }

  const existing = memoryIpBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    memoryIpBuckets.set(clientKey, {
      count: 1,
      resetAt: now + MINUTE_WINDOW_MS,
    });
    memoryDailyBucket.count += 1;
    return {
      allowed: true,
      limit: perMinuteLimit,
      remaining: Math.max(0, perMinuteLimit - 1),
      retryAfterSeconds: 60,
    };
  }

  if (existing.count >= perMinuteLimit) {
    return {
      allowed: false,
      reason: "ip_minute",
      limit: perMinuteLimit,
      remaining: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      ),
    };
  }

  existing.count += 1;
  memoryDailyBucket.count += 1;

  return {
    allowed: true,
    limit: perMinuteLimit,
    remaining: Math.max(0, perMinuteLimit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

interface UpstashPipelineItem {
  result?: unknown;
  error?: string;
}

async function runUpstashPipeline(
  url: string,
  token: string,
  commands: Array<Array<string | number>>,
): Promise<UpstashPipelineItem[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Upstash HTTP ${response.status}`);
    }

    const data = (await response.json()) as UpstashPipelineItem[];
    if (!Array.isArray(data)) {
      throw new Error("Unexpected Upstash pipeline payload");
    }
    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function checkUpstashRateLimit(
  clientKey: string,
  url: string,
  token: string,
  perMinuteLimit: number,
  dailyCap: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const minuteBucket = Math.floor(now / MINUTE_WINDOW_MS);
  const secondsLeftInMinute = Math.max(
    1,
    Math.ceil(((minuteBucket + 1) * MINUTE_WINDOW_MS - now) / 1000),
  );
  const { dayKey, secondsUntilMidnight } = getUtcDayInfo(now);

  const ipKey = `pd:rl:ip:${clientKey}:${minuteBucket}`;
  const dailyKey = `pd:rl:daily:${dayKey}`;

  // Increment IP counter first so blocked IP bursts do not consume the global daily cap
  const ipRes = await runUpstashPipeline(url, token, [
    ["INCR", ipKey],
    ["EXPIRE", ipKey, 70, "NX"],
    ["GET", dailyKey],
  ]);

  const ipCount = Number(ipRes[0]?.result ?? 0);
  const currentDaily = Number(ipRes[2]?.result ?? 0);

  if (ipCount > perMinuteLimit) {
    return {
      allowed: false,
      reason: "ip_minute",
      limit: perMinuteLimit,
      remaining: 0,
      retryAfterSeconds: secondsLeftInMinute,
    };
  }

  if (currentDaily >= dailyCap) {
    return {
      allowed: false,
      reason: "daily_cap",
      limit: dailyCap,
      remaining: 0,
      retryAfterSeconds: secondsUntilMidnight,
    };
  }

  const dailyRes = await runUpstashPipeline(url, token, [
    ["INCR", dailyKey],
    ["EXPIRE", dailyKey, secondsUntilMidnight + 60, "NX"],
  ]);

  const updatedDaily = Number(dailyRes[0]?.result ?? 0);
  if (updatedDaily > dailyCap) {
    return {
      allowed: false,
      reason: "daily_cap",
      limit: dailyCap,
      remaining: 0,
      retryAfterSeconds: secondsUntilMidnight,
    };
  }

  return {
    allowed: true,
    limit: perMinuteLimit,
    remaining: Math.max(0, perMinuteLimit - ipCount),
    retryAfterSeconds: secondsLeftInMinute,
  };
}

export async function checkRateLimit(
  clientKey: string,
): Promise<RateLimitResult> {
  const { perMinuteLimit, dailyCap, upstashUrl, upstashToken } =
    getRateLimitConfig();

  if (upstashUrl && upstashToken) {
    try {
      return await checkUpstashRateLimit(
        clientKey,
        upstashUrl,
        upstashToken,
        perMinuteLimit,
        dailyCap,
      );
    } catch (error) {
      console.error("Upstash rate limit error, falling back to memory:", error);
    }
  }

  return checkMemoryRateLimit(clientKey, perMinuteLimit, dailyCap);
}
