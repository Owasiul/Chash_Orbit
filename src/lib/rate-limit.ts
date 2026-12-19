// In-memory sliding-window rate limiter, keyed by client IP.
//
// State lives in this server process only: with several instances each one
// counts separately. Swap the Map for a shared store (e.g. Redis/Upstash) if
// the app is ever scaled horizontally.

const SWEEP_EVERY = 500; // prune idle keys every N checks so the map can't grow unbounded

export interface RateLimiter {
  /** Records a request and returns false if the caller is over the limit. */
  check(key: string, now?: number): boolean;
}

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  const hits = new Map<string, number[]>();
  let checks = 0;

  return {
    check(key, now = Date.now()) {
      if (++checks % SWEEP_EVERY === 0) {
        for (const [k, ts] of hits) {
          if (!ts.length || now - ts[ts.length - 1] >= windowMs) hits.delete(k);
        }
      }
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

export function clientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'anonymous'
  );
}

export function tooManyRequests(locale: 'en' | 'bn-BD' = 'en', retryAfterSec = 60): Response {
  return new Response(
    JSON.stringify({
      error:
        locale === 'bn-BD'
          ? 'খুব বেশি অনুরোধ এসেছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Too many requests. Please wait a minute and try again.',
    }),
    {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': String(retryAfterSec) },
    },
  );
}
