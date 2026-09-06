# 023: Restore supported Reddit networking

Date: 2026-09-07. Existing Nightfeed checkout, preserving the uncommitted September review. No commit, push or deployment. Scope is Reddit networking, required media repairs, tests and documentation.

**LIVE REDDIT IS NOT YET VERIFIED.** The supported OAuth integration is implemented. Approved client credentials and owner consent are absent. Reddit must also confirm this adult-content use case is eligible. No authenticated live feature is claimed.

## Request map before changes

| Nightfeed surface | Previous path | Repaired OAuth path |
|---|---|---|
| App/useMediaListing -> api -> subreddit route -> redditClient | `www.reddit.com/r/{name}/{sort}.json` | `/r/{name}/{sort}` |
| Keyword/include/exclude search via same route | `/r/{name}/search.json` | `/r/{name}/search`, `q`, `restrict_sr`, `sort`, `t`, `include_over_18` |
| Author browse -> user route -> redditClient | `/user/{name}/submitted/{sort}.json` | `/user/{name}/submitted?sort=...&t=...` |
| SearchBar -> api -> reddit route's separate fetch | `/subreddits/search.json` | `/subreddits/search` |
| Related hook -> reddit route's separate fetch | `/r/{name}/about.json`, then community search | `/r/{name}/about`, then authenticated search |
| New NSFW directory -> nsfw route -> redditClient | `/subreddits/new.json` | `/subreddits/new` |
| Viewer/feed CommentsPanel -> api comment cache -> reddit route's separate fetch | validated permalink plus `.json` | validated `/r/{name}/comments/{postId}` |
| Listing normalization -> grid/viewer/feed | normalizePost, Reddit media/preview/gallery fields | same public item contract, tested repairs below |
| Media retrieval | browser/CDN URLs, HLS/DASH engines, companion audio, RedGIFs proxy/embed | retained, no OAuth headers sent to media hosts |

Read CLAUDE, README, TESTING, memory, issue 022, environment example, all listed routes, frontend request/ownership code, media normalizer/player and relevant tests. Searched `.json`, `reddit.com`, `REDDIT_*`, fetches, headers and token/OAuth references. No Reddit auth existed. The legacy client also contained unused Instagram service helpers; these were moved unchanged to their own module and re-exported so Reddit auth cannot leak into that path.

## Live reproduction, before implementation

Five serial GETs used the actual configured behavior: `Accept: application/json`, `User-Agent: SubredditMediaViewer/1.0`, no Authorization, no request body/Content-Type. Redirect mode was manual for inspection, not followed. Production previously rejected redirects as well.

| Operation | `https://www.reddit.com` target | Result |
|---|---|---|
| Listing | `/r/pics/hot.json?limit=1&raw_json=1` | 403 |
| Community search | `/subreddits/search.json?q=pics&limit=1&raw_json=1` | 403 |
| About | `/r/pics/about.json?raw_json=1` | 403 |
| Comments | `/r/reddit/comments/12qwagm/.json?limit=1&depth=2&sort=top&raw_json=1` | 403 |
| User submissions, exact old builder | `/user/spez/submitted/hot.json?limit=1&raw_json=1` | 403 |

All five returned `Content-Type: text/html`, `Server: snooserv`, `Retry-After: 0`, no Location and no X-Ratelimit-Used/Remaining/Reset. Each body was 189,906 characters and contained the same network-security blocking message. Raw HTML was inspected transiently, not saved or sent to the browser. No credentials or cookies were sent. The user path was independently wrong, but Reddit blocked even valid listing/search/about paths before usable API data arrived.

Root cause chain: media unavailable -> no listing JSON -> Reddit edge returns HTML 403 -> unidentified anonymous API traffic -> client lacks registered OAuth and the required identifiable User-Agent. Current official documentation explicitly blocks unidentified traffic. The precise internal IP/UA/security rule is not observable, so the evidence does **not** prove changing User-Agent alone would resolve it or that approved OAuth will necessarily clear this network's block.

## Engineering changes

- Dedicated auth, transport and API client, all under 200 lines: validated backend config, permanent authorization-code consent helper, read/history scopes, refresh-token acquisition, expiry margin, token reuse, shared in-flight work and independent caller cancellation.
- Fixed OAuth origin, Basic credentials only at the token endpoint, bearer only at the API endpoint, no unchecked redirects, bounded headers/body waits and rate-limit pauses. API/credential rejection has no automatic retry loop.
- Every Reddit route migrated. User sort/time-range endpoint corrected. Search now sends the requested over-18 filter. Malformed upstream listings no longer appear as successful empty feeds. Related About errors are no longer swallowed and followed by another request.
- Existing comment URL validation retained; normalized comment post ID verified. Top/depth-two defaults preserved, optional sort/depth bounded. Frontend comments cancel on switch/close, retain response ownership and successful short caching, and permit retry/reopening. Search and related discovery cancel stale requests and expose safe errors.
- Images, scores, authors, flair, NSFW markers, previews and gallery ordering retained. Failed gallery metadata and removed posts are excluded. RedGIFs watch links without oEmbed now normalize. Exact Reddit host boundaries fixed. Audio-bearing hosted video retains companion candidates, used only for MP4 fallback rather than duplicating HLS/DASH audio. Existing VideoPlayer reload, autoplay, cleanup and fallback behavior covered by regressions.
- Safe diagnostics include code/phase/status/retry seconds only. Runtime secrets never enter frontend configuration, URLs or responses. Bootstrap is a temporary loopback listener with state verification, no LAN auth endpoint, no secret logging and gitignored `.env` storage.

## Validation

The new tests were written and run failing before implementation. Auth, request and route suites use synthetic authenticated responses. Media tests reproduce pre-existing failures before their repairs. Browser fixtures are labeled synthetic, not captured live OAuth responses.

Final check counts are recorded in TESTING.md after the complete regression run. The new E2E runs the **real Express/auth/normalization stack** with a mocked upstream, then drives browser sorts, automatic pagination, keyword search/time range, URL reload, original links, comments/reopen, author browse, video readiness and return to browse on desktop/mobile. The first scenario incorrectly expected a manual Load more button after the visible sentinel had already paginated; its assertion was corrected to verify the actual automatic page request and added card. Test cleanup now waits for the final search response before disposing its fixture server.

Live post-migration checks: the verifier exits nonzero on `REDDIT_NOT_CONFIGURED`; nine local HTTP checks (Hot/New/Top, keyword, community search, related/About, comments, user, new communities) consistently return safe 503 configuration errors. The real mobile browser path exercised sorts, retry and suggestions without fixture interception: no uncaught page errors, no horizontal overflow; console resource errors are the expected 503 responses. Backend logs contain only safe diagnostics. No live token request was attempted using invented credentials. Authenticated pagination, comments, media playback and mature content remain unverified.

## Final Reddit audit

1. **Why 403?** Reddit's network-security layer rejected all five unauthenticated requests with HTML. Missing registered OAuth is the architectural failure; the exact private security rule cannot be inferred.
2. **Anonymous architecture obsolete?** Yes as a reliable supported integration under the current official rules. The `.json` suffix itself is not the root cause.
3. **Current requirements?** Explicit approval, issued OAuth access, truthful contact User-Agent, scopes and access limits. See the linked official sources in the setup guide.
4. **What changed?** Central backend OAuth/token lifecycle, all routes, cancellation, rate/error handling, corrected user endpoint, media repairs and setup tooling.
5. **Live features working?** None of the authenticated Reddit features has been verified. Only the missing-configuration behavior was validated live through Nightfeed.
6. **Remaining limits?** Approval/account/content eligibility, possible network restrictions, live response/media verification, and physical-phone playback. Existing plain links without media remain outside the media grid; originals remain linked for normalized posts. Comments retain the existing bounded top/reply view, not the entire `morechildren` tree.
7. **NSFW available?** Synthetic NSFW fields/filters work. Explicit-content availability is not established and ordinary OAuth does not override Reddit restrictions. No moderator or age-gate workaround is implemented.
8. **Comments working?** Authenticated mock route and browser flows pass, including correct post, sort/depth, retry, cancellation and reopening. Live pending access.
9. **Reddit video working?** Normalization/player regressions and synthetic browser MP4 playback pass; HLS/DASH fallback tests pass. Live authenticated CDN playback and physical-device audio pending access.
10. **Credentials protected?** Backend-only configuration and memory; no bearer tokens to CDN/browser or arbitrary hosts; state-checked local setup; safe error/log fields; examples contain placeholders only.
11. **Tests added?** Auth/token, status/timeout/abort/rate tests; authenticated routes and HTTP disconnect; consent helper; media fixtures; frontend comment/request/search ownership; player companion audio; full-stack mocked OAuth E2E.
12. **Live tests passed?** Reproduction and diagnosis are confirmed; local missing-configuration handling passes. No successful authenticated upstream request or playback is claimed.
13. **Owner action?** Obtain explicit approval for Nightfeed's actual external adult browsing use case, configure the issued web client, authorize with the helper, and perform live verification. Exact steps: [Reddit access](../docs/reddit-access.md).

No further Nightfeed task was started.
