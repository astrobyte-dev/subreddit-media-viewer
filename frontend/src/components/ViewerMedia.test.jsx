import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ViewerMedia from './ViewerMedia';
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it('falls back to the original RedGIFs embed when the native stream fails', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  const { container } = render(<ViewerMedia current={{ kind: 'embed', provider: 'RedGIFs', id: 'fixture', url: 'https://www.redgifs.com/ifr/fixture' }} post={{ title: 'Fixture' }} />);
  fireEvent.error(container.querySelector('video'));
  await waitFor(() => expect(container.querySelector('iframe')).toHaveAttribute('src', expect.stringContaining('redgifs.com/ifr/fixture')));
});
