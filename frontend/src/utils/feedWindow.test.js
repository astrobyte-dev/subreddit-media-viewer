import { describe, it, expect } from 'vitest';
import { computeFeedWindow } from '@/utils/feedWindow';

describe('computeFeedWindow', () => {
  it('windows around a middle item', () => {
    expect(computeFeedWindow(5, 10)).toEqual({ start: 4, end: 6 });
  });

  it('clips at the start of the list', () => {
    expect(computeFeedWindow(0, 10)).toEqual({ start: 0, end: 1 });
  });

  it('clips at the end of the list', () => {
    expect(computeFeedWindow(9, 10)).toEqual({ start: 8, end: 9 });
  });

  it('handles a single-item list', () => {
    expect(computeFeedWindow(0, 1)).toEqual({ start: 0, end: 0 });
  });

  it('returns an empty range for an empty list', () => {
    expect(computeFeedWindow(0, 0)).toEqual({ start: 0, end: -1 });
  });

  it('clamps an out-of-range active index', () => {
    expect(computeFeedWindow(99, 10)).toEqual({ start: 8, end: 9 });
    expect(computeFeedWindow(-5, 10)).toEqual({ start: 0, end: 1 });
  });

  it('honours a custom radius', () => {
    expect(computeFeedWindow(5, 10, 2)).toEqual({ start: 3, end: 7 });
  });
});
