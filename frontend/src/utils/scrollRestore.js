const POLL_INTERVAL_MS = 50;
const DEFAULT_DEADLINE_MS = 1000;

function canAccommodate(y) {
  return document.documentElement.scrollHeight - window.innerHeight >= y;
}

// Restores window scroll to y once layout is tall enough to land there.
// A single requestAnimationFrame is not enough on mobile: the grid has not
// finished laying out at the new viewport height when feed mode unmounts,
// so an immediate scrollTo silently caps at 0. Polls with timers rather
// than requestAnimationFrame because browsers throttle rAF on occluded or
// backgrounded pages and the restore would then never fire. Scrolls
// best-effort at the deadline. Returns a cancel function.
export function restoreScrollWhenReady(y, { deadlineMs = DEFAULT_DEADLINE_MS } = {}) {
  if (canAccommodate(y)) {
    window.scrollTo(0, y);
    return () => {};
  }

  const deadline = Date.now() + deadlineMs;
  const timer = setInterval(() => {
    if (!canAccommodate(y) && Date.now() < deadline) return;
    clearInterval(timer);
    window.scrollTo(0, y);
  }, POLL_INTERVAL_MS);

  return () => clearInterval(timer);
}
