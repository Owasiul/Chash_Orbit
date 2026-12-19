import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, clientIp, tooManyRequests } from '@/lib/rate-limit';

describe('rate limiter', () => {
  it('allows up to the limit inside the window, then blocks', () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000 });
    assert.equal(limiter.check('a', 0), true);
    assert.equal(limiter.check('a', 10), true);
    assert.equal(limiter.check('a', 20), true);
    assert.equal(limiter.check('a', 30), false);
    // other clients are counted separately
    assert.equal(limiter.check('b', 30), true);
  });

  it('lets requests through again once the window slides past', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    assert.equal(limiter.check('a', 0), true);
    assert.equal(limiter.check('a', 999), false);
    assert.equal(limiter.check('a', 1000), true);
  });

  it('reads the first forwarded IP', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } });
    assert.equal(clientIp(req), '1.2.3.4');
    assert.equal(clientIp(new Request('http://x')), 'anonymous');
  });

  it('builds a 429 with Retry-After', async () => {
    const res = tooManyRequests('en', 30);
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('Retry-After'), '30');
    assert.match((await res.json()).error, /Too many requests/);
  });
});
