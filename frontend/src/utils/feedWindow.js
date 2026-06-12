// The range of feed items worth mounting: the active one plus `radius`
// neighbours on each side, clipped to the list. Everything outside renders
// as an empty same-height placeholder so scroll geometry stays intact.
export function computeFeedWindow(activeIndex, itemCount, radius = 1) {
  if (itemCount <= 0) return { start: 0, end: -1 };
  const clamped = Math.max(0, Math.min(itemCount - 1, activeIndex));
  return {
    start: Math.max(0, clamped - radius),
    end: Math.min(itemCount - 1, clamped + radius)
  };
}
