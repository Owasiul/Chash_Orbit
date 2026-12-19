// Route-level tests for request validation and rate limiting. Every request
// here is rejected before any NASA, database or AI call is made, so they run
// offline.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { POST as analyzeImage } from '@/app/api/analyze/route';
import { POST as analyzeField } from '@/app/api/field/analyze/route';
import { POST as addCrop } from '@/app/api/crops/route';

let ipCounter = 0;
function post(url, body, ip = `10.0.0.${++ipCounter}`) {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/analyze (crop image)', () => {
  it('rejects a missing image', async () => {
    const res = await analyzeImage(post('/api/analyze', { notes: 'x' }));
    assert.equal(res.status, 400);
  });

  it('rejects an oversized image', async () => {
    const huge = 'data:image/jpeg;base64,' + 'A'.repeat(12 * 1024 * 1024);
    const res = await analyzeImage(post('/api/analyze', { imageBase64: huge }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /too large/i);
  });

  it('rejects a non-image MIME type', async () => {
    const res = await analyzeImage(post('/api/analyze', { imageBase64: 'data:application/pdf;base64,AAAA' }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /unsupported image type/i);
  });

  it('rate-limits after 5 requests a minute from one client', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await analyzeImage(post('/api/analyze', {}, '192.168.99.1'))).status);
    }
    assert.deepEqual(statuses, [400, 400, 400, 400, 400, 429]);
  });
});

describe('POST /api/field/analyze', () => {
  it('rejects invalid JSON', async () => {
    const res = await analyzeField(post('/api/field/analyze', '{not json'));
    assert.equal(res.status, 400);
  });

  it('rejects out-of-range coordinates', async () => {
    const res = await analyzeField(post('/api/field/analyze', { latitude: 120, longitude: 90, desiredCrops: ['Rice'] }));
    assert.equal(res.status, 400);
  });

  it('rejects an empty crop list', async () => {
    const res = await analyzeField(post('/api/field/analyze', { latitude: 23.8, longitude: 90.4, desiredCrops: [] }));
    assert.equal(res.status, 400);
  });
});

describe('POST /api/crops (custom crop)', () => {
  it('rejects a missing or overlong name', async () => {
    assert.equal((await addCrop(post('/api/crops', {}))).status, 400);
    assert.equal((await addCrop(post('/api/crops', { name: 'x'.repeat(200) }))).status, 400);
  });
});
