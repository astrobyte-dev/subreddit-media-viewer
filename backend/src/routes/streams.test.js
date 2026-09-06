import { afterEach, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
afterEach(() => mock.restoreAll());
it('streams partial media with range headers and private caching', async () => {
  const stub = mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([1, 2, 3]), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-2/20', 'Content-Length': '3' } }));
  const response = await request(app).get('/api/coomer/stream').query({ url: 'https://n4.coomer.st/data/video.mp4' }).set('Range', 'bytes=0-2');
  assert.equal(response.status, 206);
  assert.equal(response.headers['content-range'], 'bytes 0-2/20');
  assert.match(response.headers['cache-control'], /private/);
  assert.equal(stub.mock.calls[0].arguments[1].headers.Range, 'bytes=0-2');
  assert.equal(stub.mock.calls[0].arguments[1].redirect, 'error');
});
