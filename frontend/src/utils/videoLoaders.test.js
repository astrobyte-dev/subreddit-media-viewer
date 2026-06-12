import { describe, it, expect, vi } from 'vitest';
import { loadHls } from '@/utils/videoLoaders';

vi.mock('hls.js', () => ({
  default: { isSupported: () => true, marker: 'mock-hls' }
}));

describe('loadHls', () => {
  it('resolves the hls.js default export', async () => {
    const Hls = await loadHls();
    expect(Hls.marker).toBe('mock-hls');
    expect(Hls.isSupported()).toBe(true);
  });
});
