# 022: Product, reliability, and architecture review

Date: 2026-09-06. Implemented and verified in the local Nightfeed checkout. No deployment or Git push performed.

## Outcome

The mobile browse screen gives media substantially more of the first screen. Search, source, and sort remain immediately available. Discovery expands on demand, while the Library and Filters hold the deeper controls. The viewer separates media from post details, with reachable navigation and a comments sheet. Feed mode has explicit sound, pause, save, comments, navigation, and exit controls alongside its existing gestures.

The baseline had 46 unit tests and 19 passing browser scenarios (one skipped). The final implementation passes 77 unit tests and all 34 browser scenarios.

## Findings and repairs, by priority

| Priority | Finding | Implemented response |
|---|---|---|
| P0 | Comment requests accepted arbitrary upstream destinations; Coomer media validation accepted lookalike domains. | Exact HTTPS host validation, comment-path validation, no unchecked redirects. |
| P1 | Source/page requests could finish after switching feeds, and duplicate pagination requests could race. | Abortable listing sessions, synchronous in-flight guard, stale-response rejection, page deduplication, repeated-cursor termination. |
| P1 | Sound or active-video changes reattached the media source. | Separate playback preference changes from source attachment; preserve lazy HLS/DASH loading and engine cleanup. |
| P1 | Upstream failures could expose diagnostics, hang, or appear to be a successful empty feed. | Bounded metadata requests, clear errors, explicit retry, Coomer 429 propagation, bounded caches. |
| P1 | Failed subreddit lookup could change the blocklist. | Failure remains an error state; hiding content is an explicit, reversible action. |
| P1 | Viewer and library interactions had inconsistent focus, keyboard, and dismissal behavior. | Shared focus trap, body scroll lock, Escape handling, focus restoration, browser Back closes viewer. |
| P1 | Virtualized long grids measured their origin from a moving rendered block. | Stable wrapper origin, bounded row window, resize/scroll regression coverage with 240 items. |
| P1 | Default local ordering replaced the source's Hot/Top ordering. | Preserve source order by default; retain explicit local sort options. |
| P1 | Mobile discovery and controls pushed media far down the page. | Compact header, collapsible discovery, two-column cards, bottom navigation, taller touch targets. |
| P2 | Advanced date filtering was inactive, duration had duplicate state, and media filters could contradict one another. | Effective filter selection, one duration state, working date filter, complete clear-all behavior, invalid duration range feedback. |
| P2 | Reset in advanced search immediately altered live results, even if cancelled. | Reset affects the draft until Apply; cancellation preserves live filters. |
| P2 | Query/author URLs and malformed stored settings restored inconsistently. | Source-aware initialization, shape checks, URL query restoration, atomic browse history. |
| P2 | Favorites outside the current feed could not reopen in-app. | New saves include a media snapshot; old records retain original-link fallback. |
| P2 | Favorite keyboard events bubbled into card activation. | Card shortcuts ignore events originating in nested controls. |
| P2 | Comments could display a previous post's delayed response. | Per-request response ownership, independent loading/error/retry state. |
| P2 | Automatic scanning could run indefinitely through empty pages. | Stop automatic empty-result scanning after three fetched pages; retain explicit Load more. |

## Design and accessibility

- Header: recognizable Nightfeed mark, native labeled source/sort selects, full-width mobile search.
- Browse: compact feed context, save-community action, expandable discovery, visible filter chips.
- Cards: consistent proportions, quieter metadata, two columns on mobile, reachable favorite/more actions; density preferences retained.
- Library: named sections for favorites, communities, recent searches, saved searches, filters, discovery, blocklist, and preferences.
- Viewer: separate frame, media, metadata/actions, embeds, and comments. Native MP4/HLS/DASH controls, Reddit companion audio, galleries, images, audio, and external embeds remain supported. RedGIFs falls back to its embed if native playback fails.
- Feed: existing windowing and scroll restoration retained. Only active media plays; hidden tabs and open comments pause it.
- Dialogs: trapped focus, initial focus, Escape, body scroll lock, and return focus. Nested comments dismiss independently.
- Search: active-option semantics and immediate submit use the current input even before debounce completes.
- Common mobile controls meet 44px targets; safe-area padding, viewport-height sizing, visible focus, and reduced-motion styling remain available.

## Refactoring

| File | Before | After |
|---|---:|---:|
| App.jsx | 1,023 lines | 535 lines |
| LightboxModal.jsx | 881 | 68 |
| VideoPlayer.jsx | 596 | 390 |
| styles.css | 2,674 | 1 import |

New modules own listing requests, browse history, viewer history, dialog lifecycle, initialization, filtering/order, playback attachment/controls, library sections, viewer sections, and browse result states. The stylesheet now imports feature partials; the largest is 362 lines. All new JS/JSX files are below 200 lines, and CSS partials are below 400.

App remains above its 300-line target. Its remaining orchestration and persistence wiring are explicit follow-up debt; this review substantially shrinks it without introducing a new state framework. Source clients also retain legacy parsing and normalization complexity. Removed stale source-specific UI branches and obsolete viewer styles from the changed paths.

## Performance and privacy evidence

| Measurement | Baseline | Final |
|---|---:|---:|
| First card top, mobile 412 x 915 | 624px | 311px |
| Mobile columns, default density | 1 | 2 |
| Main JS, minified | 277.31KB | 271.52KB |
| Main JS, gzip | 84.31KB | 84.16KB |
| CSS, minified | 49.72KB | 57.66KB |

The strongest gains are interaction and request-lifecycle improvements, not a large bundle reduction. CSS grew to support the new layouts. HLS (523.86KB) and DASH (812.86KB) remain separate lazy chunks and trigger the existing Vite large-chunk advisory.

Touch devices no longer start hover-preview downloads. Feed mode still mounts only the active item and its neighbors. Long grids retain fewer than 100 mounted cards in the tested 240-item scroll/resize scenario. Filter requests are debounced, obsolete listing requests abort, and empty scanning is bounded. No FPS, battery, or real-device throughput claim is made.

Backend request logs now contain method, status, and timing without browsing URLs or search terms. API responses are private/no-store. Streaming uses backpressure, forwards byte-range headers, and aborts on client disconnect; only the header wait is timed, so long videos are not truncated by a fixed whole-stream deadline.

## Validation

- `npm test`: 13 backend tests and 64 frontend tests passed.
- `npm run test:e2e`: 34 passed, zero skipped, Chromium desktop and Android mobile emulation at 412 x 915.
- `npm run lint`: exit 0, zero errors. Warnings reduced from 43 to 18 (4 backend, 14 frontend). Remaining warnings concern existing/extracted effect-based synchronization and unused legacy code; they were not suppressed.
- `npm run build`: passed. Existing lazy player chunk-size advisory remains.
- `git diff --check`: passed; Git also reports normal Windows line-ending normalization notices.
- Browser interaction and screenshot checks at 412 x 915, 1440 x 1000, and 915 x 412: browse, Library/Preferences, viewer, comments, close/return. No horizontal overflow or uncaught page errors observed.
- Live backend checks: health 200; YouTube, Eporner, and Coomer searches returned 200 with media. Reddit returned upstream 403 with the app's safe recovery message.
- The in-app browser tool reported no available browser. Local Playwright Chromium was used for browser checks and screenshots.

Regression tests cover obsolete page responses, duplicate pagination, empty-page counts, malformed storage, favorite snapshots, browse history, viewer Back behavior, dialog focus, filter semantics, draft cancellation, comments ownership, playback preference changes without reload, native HLS and MP4 fallback, cancelled loader imports, RedGIFs embed fallback, media controls, upstream URL boundaries, and streaming ranges.

Browser scenarios cover above-fold media, keyboard favorite behavior, empty-filter recovery, query/author URL refresh, failed lookup preserving blocklist, long-grid scrolling and resize, feed exit/scroll restoration, real fixture-video playback, feed windowing, favorites, and comments. Deterministic fixtures isolate app regressions from changing upstream services.

## Deliberate boundaries

- Preserved React/Vite/plain JS, dependencies, Node engine, localStorage keys, LAN usage, source choices, and existing data. No auth, database, framework migration, or provider added.
- Kept Reddit's richer filters while scoping them away from other sources. Did not formalize a speculative universal adapter interface.
- Replaced viewer swipe navigation with visible navigation buttons and keyboard/wheel controls. Feed mode retains the swipe-oriented browsing surface.
- Preserved the feed roadmap without claiming watch-time ranking, follow/unfollow, double-tap/long-press gestures, backup, or PWA installation are complete.
- No attempt to bypass Reddit's upstream restriction. Live Reddit playback/comments could not be verified from this network; app behavior was covered with fixtures.
- Mobile emulation is not a physical S22 Ultra test. Hardware decoding, thermal behavior, Bluetooth sound, real LAN latency, and browser autoplay permissions remain device-validation work.

## Remaining improvements, ranked

1. Resolve the environment's Reddit access and validate a full session on the actual S22 Ultra, including mixed HLS/DASH/RedGIFs audio and repeated scroll/exit cycles.
2. Implement the already planned state backup/export path, including visible storage-quota failures. Full favorite snapshots make this more useful; current state remains browser-local.
3. Complete feed ranking/watch tracking and gesture features in the existing PRD, using actual browsing feedback to choose priorities.
4. Continue shrinking App's persistence/orchestration and source client parsing into tested modules; retire remaining lint warnings and unused legacy styles incrementally.
5. Measure real-device memory, decode load, and long-session performance before adjusting prebuffering, cache limits, or adaptive image delivery.

## Acceptance review

- [x] Implemented user journey and mobile layout improvements, with advanced capabilities retained.
- [x] Repaired reproducible data, playback, navigation, filtering, and upstream-boundary bugs.
- [x] Added tests for new pure logic/hooks and updated affected browser coverage.
- [x] Ran unit tests, lint, build, browser scenarios, responsive screenshots, and live source checks.
- [x] Reviewed final screenshots and interaction paths; corrected the long-grid regression and preserved RedGIFs fallback.
- [x] Updated README, TESTING, and session memory; recorded remaining limits explicitly.
