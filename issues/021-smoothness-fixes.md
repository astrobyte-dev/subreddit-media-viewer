# 021 — Smoothness fixes from the June 2026 audit

Audit verdict: the grid is in good shape (virtualized, lazy images, reserved aspect ratios). The clunk concentrates in feed mode and startup. Four fixes, ordered by user-felt impact, each its own commit.

## Scope

### A. Feed-mode chromeless regression (P1, documented followup)

`VideoPlayer.jsx:462` runs `video.controls = !prebufferOnly` inside the source-attach effect, after the JSX `controls={controls}` binding. Feed mode's `controls={false}` is overwritten back to `true` the moment the effect fires. This is the exact followup flagged in memory.md under issue 020 (surfaced bug 2).

Fix: extend the 011 suspension to line 462: `video.controls = !prebufferOnly && controls;`. Add one native v.redd.it video item to `frontend/tests/e2e/fixtures/subreddit-pics.json` so the skipped "native video controls are absent" E2E test runs.

### B. Mobile scroll-restore race (P1, documented followup)

`useMode.js` restores grid scroll with a single `requestAnimationFrame(() => window.scrollTo(0, y))`. On mobile the grid has not finished layout at the new viewport height, so `scrollTo` silently caps at 0 and the user loses their place. This is surfaced bug 1 from issue 020.

Fix: poll across frames until `document.documentElement.scrollHeight` can accommodate `y` (with a frame-count cap so it cannot spin forever), then scroll. Remove the `test.skip(isMobile, ...)` from the E2E spec.

### C. Feed mode mounts everything (P0)

`FeedMode.jsx` maps all items to full `FeedItem`s. Every video mounts a `VideoPlayer` with autoplay and loop; entering feed mode with a loaded grid starts dozens of simultaneous downloads and decodes. Modern vertical feeds mount a window around the active item and play only the active one.

Fix: track the active index from container scroll position (items are exactly one viewport tall, so `round(scrollTop / clientHeight)` is exact and needs no IntersectionObserver). Mount real `FeedItem`s only for active ± 1; all other slots render an empty placeholder of identical height so scroll geometry and snap points are unchanged. Only the active item gets `autoPlay`.

### D. hls.js in the main bundle (P2)

`dashjs` is already dynamically imported; `hls.js` is static and lands ~400 KB in the main chunk (799 KB total, 246 KB gzip). Load it the same way dash is loaded.

## Out of scope

- File shrinks for `App.jsx`, `LightboxModal.jsx`, `styles.css` (tracked separately in memory.md).
- README rewrite (stale SimpCity/Instagram copy) beyond a note in memory.md.
- `FeedItem` image `loading="lazy"`: superseded by windowing (only ~3 items mount).

## Acceptance criteria

- [x] Feed-mode videos render without native controls; the previously skipped chromeless E2E test runs (not skips) and passes.
- [x] Exiting feed mode restores grid scroll position on `chromium-mobile`; the `test.skip(isMobile, ...)` line is gone and the test passes (6/6 repeats).
- [x] With N items in feed mode, at most 3 are mounted as real `FeedItem`s; the rest are fixed-height placeholders. Unit test covers the window computation; component test covers placeholder rendering.
- [x] Only the active feed item has `autoPlay`; neighbours are mounted paused. Verified by scripted browser smoke: swiping flips active/paused correctly.
- [x] `hls.js` is no longer in the main chunk; main chunk dropped 799 KB to 277 KB minified (246 KB to 84 KB gzip).
- [x] `npm run lint`, `npm test` (both packages), `npm run test:e2e`, `npm run build` all pass.
- [x] Smoke: scripted real-browser pass against fixture stubs (enter feed, video plays chromeless, swipe, exit restores scroll exactly). Real-Reddit click-through was blocked by an upstream 403 rate-limit lockout during the session; a phone smoke with live data is the remaining follow-through.

## Surfaced during smoke (fixed in this issue)

Embed items rendered `null` in feed mode with no slot div, so the windowing index math misaligned and the wrong item was marked active. Fixed by playing RedGIFs through the backend stream proxy (lightbox parity, so RedGIFs items now appear in the feed at all) and filtering remaining unplayable kinds via `isFeedRenderable` before windowing.

## Self-test instructions

1. `npm run test:e2e` from the repo root; confirm the two previously-skipped tests now execute.
2. `npm run build`; read the chunk table, confirm hls is its own chunk.
3. `npm run dev`, open `http://localhost:5173`, load a video-heavy subreddit, enter feed mode, open devtools Network tab: only the active (and at most two neighbour) media requests should be in flight.
