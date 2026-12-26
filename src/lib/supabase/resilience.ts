/**
 * Resilience, Caching, and Rate-Limiting Helpers
 * ----------------------------------------------
 * Specifically tuned for Supabase Nano compute (shared CPU, 0.5 GB RAM):
 *  - Short TTL server cache collapses bursts of 200 concurrent reads into ~1 DB query
 *  - Cached signed URL map minimizes Storage API calls & egress churn
 *  - Sliding-window rate limiter protects auth/upload endpoints from burst exhaustion
 *  - Exponential backoff + jitter retries transient 429/502/503/timeout failures safely
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const ttlCache = new Map<string, CacheEntry<unknown>>();
const signedUrlCache = new Map<string, CacheEntry<string>>();
const rateBuckets = new Map<string, number[]>();

const MAX_CACHE_ENTRIES = 1000;

function pruneMap<T>(map: Map<string, CacheEntry<T>>) {
  if (map.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) map.delete(k);
  }
  if (map.size > MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

export function getCachedValue<T>(key: string): T | null {
  const hit = ttlCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    ttlCache.delete(key);
    return null;
  }
  return hit.value as T;
}

export function setCachedValue<T>(key: string, value: T, ttlMs: number) {
  ttlCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  pruneMap(ttlCache);
}

export function invalidateCachePrefix(prefix: string) {
  for (const key of ttlCache.keys()) {
    if (key.startsWith(prefix)) ttlCache.delete(key);
  }
}

export function getCachedSignedUrl(storagePath: string): string | null {
  const hit = signedUrlCache.get(storagePath);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    signedUrlCache.delete(storagePath);
    return null;
  }
  return hit.value;
}

export function setCachedSignedUrl(storagePath: string, url: string, ttlMs = 45 * 60_000) {
  signedUrlCache.set(storagePath, { value: url, expiresAt: Date.now() + ttlMs });
  pruneMap(signedUrlCache);
}

export function invalidateSignedUrl(storagePath: string) {
  signedUrlCache.delete(storagePath);
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = rateBuckets.get(bucketKey) ?? [];
  const active = prev.filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((active[0] + windowMs - now) / 1000));
    rateBuckets.set(bucketKey, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  rateBuckets.set(bucketKey, active);
  if (rateBuckets.size > MAX_CACHE_ENTRIES) {
    const oldest = rateBuckets.keys().next().value;
    if (oldest !== undefined) rateBuckets.delete(oldest);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "local";
}

function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const msg = String((err as { message?: unknown }).message ?? "").toLowerCase();
  const code = String((err as { code?: unknown }).code ?? "").toLowerCase();
  const status = Number((err as { status?: unknown }).status ?? 0);
  if (status === 429 || status === 502 || status === 503 || status === 504) return true;
  if (code === "pgrst003" || code === "57014" || code === "53300") return true;
  return /timeout|temporarily unavailable|too many requests|rate limit|connection reset|fetch failed/.test(
    msg
  );
}

export async function withTransientRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 180
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      if (i === attempts - 1 || !isTransientError(err)) throw err;
      const jitter = Math.random() * 140;
      const delay = baseDelayMs * Math.pow(2, i) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}
