import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Bound header wait, then let streaming backpressure and client disconnects
// control the lifetime. A fixed whole-request timeout would truncate long videos.
export async function proxyStream(req, res, url, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const disconnect = () => controller.abort();
  res.once('close', disconnect);
  try {
    const upstream = await fetch(url, {
      headers: { ...headers, ...(req.headers.range ? { Range: req.headers.range } : {}) },
      signal: controller.signal,
      redirect: 'error'
    });
    clearTimeout(timer);
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified', 'etag']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(upstream.status);
    if (upstream.body) await pipeline(Readable.fromWeb(upstream.body), res);
    else res.end();
  } catch (error) {
    if (res.destroyed) return;
    if (controller.signal.aborted) throw Object.assign(new Error('Source timeout'), { name: 'TimeoutError' });
    throw error;
  } finally {
    clearTimeout(timer);
    res.removeListener('close', disconnect);
  }
}
