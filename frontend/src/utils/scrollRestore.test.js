import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { restoreScrollWhenReady } from '@/utils/scrollRestore';

function setScrollHeight(value) {
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value
  });
}

describe('restoreScrollWhenReady', () => {
  let scrollToSpy;

  beforeEach(() => {
    vi.useFakeTimers();
    scrollToSpy = vi.fn();
    vi.stubGlobal('scrollTo', scrollToSpy);
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('scrolls immediately when the page is already tall enough', () => {
    setScrollHeight(2000);
    restoreScrollWhenReady(600);
    expect(scrollToSpy).toHaveBeenCalledWith(0, 600);
  });

  it('waits until layout can accommodate the target, then scrolls', () => {
    setScrollHeight(800);
    restoreScrollWhenReady(600);
    expect(scrollToSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(120);
    expect(scrollToSpy).not.toHaveBeenCalled();

    setScrollHeight(2000);
    vi.advanceTimersByTime(60);
    expect(scrollToSpy).toHaveBeenCalledWith(0, 600);
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
  });

  it('gives up at the deadline and scrolls best-effort', () => {
    setScrollHeight(800);
    restoreScrollWhenReady(600, { deadlineMs: 300 });
    vi.advanceTimersByTime(1000);
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith(0, 600);
  });

  it('cancel stops a pending restore', () => {
    setScrollHeight(800);
    const cancel = restoreScrollWhenReady(600);
    cancel();
    setScrollHeight(2000);
    vi.advanceTimersByTime(5000);
    expect(scrollToSpy).not.toHaveBeenCalled();
  });
});
