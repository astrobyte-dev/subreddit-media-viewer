# Reddit access for Nightfeed

Checked 2026-09-07. **LIVE REDDIT IS NOT YET VERIFIED.** No Reddit client ID, client secret, refresh token, or contact User-Agent was configured in this checkout. The backend now requires approved OAuth access. It never falls back to anonymous scraping.

## What Reddit currently requires

The [Responsible Builder Policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy), updated June 5, 2026, requires explicit approval before API access. Devvit is the default development platform. Its developer ticket is the route for an application whose use case Devvit cannot support. Moderator privileges may only be used for moderation, not to unlock a personal browser.

The [Data API Wiki](https://support.reddithelp.com/hc/en-us/articles/16160319875092-Reddit-Data-API-Wiki), updated May 11, 2026, requires registered OAuth and identifies anonymous traffic as blocked. It specifies a descriptive platform/application/version/contact User-Agent. Eligible free clients get 100 queries per minute, averaged over a ten-minute window; response headers remain the operational authority. Deleted content and identifying data must be removed, including stored copies. This is not permission to archive deleted posts in favorites.

The wiki still links Reddit's [OAuth protocol documentation](https://github.com/reddit-archive/reddit/wiki/OAuth2) as technical guidance. Nightfeed uses its authorization-code flow for an approved confidential **web app**, with permanent `read history` consent and refresh-token renewal. Runtime calls go to `oauth.reddit.com`. A password/script grant is unnecessary. Installed apps cannot protect a client secret; implicit or installed-client flows would add an unnecessary second credential model here. App-only tokens lack the owner's user context and do not grant extra content permissions. These older protocol instructions do not override current approval policy, and their self-service `/prefs/apps` registration advice is not a promise that new apps can be created without approval.

The [current endpoint reference](https://www.reddit.com/dev/api/oauth) documents read-scoped listings, search, subreddit metadata and comments. User submissions are under `/user/{username}/submitted`, with `sort` as a query parameter and `history` scope. OAuth listings retain the Listing/children/post structure used by Nightfeed. There is no documented replacement media schema that would justify discarding Reddit video, gallery, preview, score, author or flair fields. Synthetic upstream tests cover those fields; a live authenticated shape check is still required.

Reddit's [official API announcement](https://redditinc.com/news/apifacts) limits explicit content via the Data API. That announcement dates from 2023; no current authoritative reversal was found. Ordinary NSFW flags and sexually explicit-content eligibility are not equivalent. `include_over_18=on` is a documented search filter, not authorization or an age-gate override. **Approval/OAuth does not promise sexually explicit Reddit access.** Ask Reddit whether this exact use case is permitted. If denied, Nightfeed cannot legitimately restore that catalogue through this API.

The [Data API Terms](https://redditinc.com/policies/data-api-terms) require the issued access information, honest identity, applicable attribution, and compliance with restrictions on content use and retention. Existing author/community metadata and original Reddit links remain. Nightfeed does not claim Reddit endorsement. This repair does not add redistribution, monetization, training, scraping, or a moderation identity. Existing browser-local favorites are retained; the owner must remove saved content deleted on Reddit and describe local snapshots honestly in the approval request.

## Smallest owner setup

1. Sign in to Reddit and visit the [official developer-access request](https://support.reddithelp.com/hc/en-us/requests/new?tf_42139884615700=api_request_type_developer_clone&ticket_form_id=14868593862164), linked from the Responsible Builder Policy. Request **non-commercial Data API access for an external personal web application**, with authorization-code OAuth and `read history` scopes. Do not register a moderator tool or assume `/prefs/apps` is open self-service.
2. Describe Nightfeed accurately, for example:

   > Nightfeed is my existing single-user React/Express media browser on my own computer and LAN phone. It reads selected subreddit listings, searches, comments, user submissions and media metadata, and links back to Reddit. It is adult/NSFW-focused, with browser-local favorites and media snapshots. It does not post, vote, message, train models or redistribute a dataset. Please confirm whether this browsing use case and sexually explicit content are permitted. Devvit's Reddit-hosted community apps do not provide this existing external browser or its local/LAN interface.

   The form currently exposes contact email, Reddit/developer username, purpose/benefit, detailed behavior, why Devvit is insufficient, source-code/platform link, and intended subreddits. Supply the actual communities you want; use `n/a` for company fields if shown. Source: `https://github.com/astrobyte-dev/nightfeed` (provide access privately if needed). Conditional form fields and approval decisions are Reddit-controlled.
3. Wait for **explicit approval**, including content eligibility. Follow Reddit's issued registration/access instructions. Request a confidential **web** client named Nightfeed. If registration is enabled, its expected fields are name, application type, description/about URL, and redirect URI. Register exactly:

   ```text
   http://127.0.0.1:8765/reddit/callback
   ```

   Do not change to an installed/script identity simply to avoid an approval failure. If Reddit offers a different approved integration, its requirements need review before use.
4. Put the approved client values in **`backend/.env` only**:

   ```dotenv
   REDDIT_CLIENT_ID=your_approved_client_id
   REDDIT_CLIENT_SECRET=your_approved_client_secret
   REDDIT_USER_AGENT=web:nightfeed:v1.0.0 (by /u/YOUR_ACTUAL_REDDIT_USERNAME)
   ```

   Run `npm run reddit:connect -w backend`. Open its authorization URL **on the backend computer**, sign in directly on Reddit, and approve `read history`. The temporary loopback helper checks a random state, exchanges the one-use code server-side, and writes `REDDIT_REFRESH_TOKEN` to the gitignored `backend/.env`. It never prints tokens or sends them to the frontend. The helper expires after five minutes. No Reddit password, device ID, configurable API hostname, or redirect environment variable is needed.
5. Restart Nightfeed and run `npm run reddit:verify -w backend`. Nonzero exit or any failed operation means access is not verified. The command exercises the real Express routes and reports only statuses, safe error codes, counts and media types. It cannot prove browser playback. If Reddit rejects approval or a network-security block persists with approved credentials, use the same official support ticket, with the safe diagnostic code. Do not rotate identities or hosts.

## Live acceptance after approval

Open `http://localhost:5173/?r=pics&media=all`. Exercise Hot, New, Top/week, Load more, keyword search in the subreddit, search suggestions, image/gallery viewer, comments, comment close/reopen/retry, author submissions, and Back to browse. Check original Reddit links. Play a returned hosted video and verify audible HLS/DASH and MP4 fallback on desktop and the phone. Confirm preview thumbnails and RedGIFs behavior, where returned. Check browser console and the backend's safe `[reddit]` diagnostics. Capture actual returned media types and any restriction separately from fixtures.

For mature content, repeat only for a community Reddit explicitly permits for this application/account. In PowerShell, set `$env:REDDIT_VERIFY_SUBREDDIT='the_approved_community'`, run the verifier, then `Remove-Item Env:REDDIT_VERIFY_SUBREDDIT`. Empty search results do not establish that a community has no posts. A 403 does not prove a specific account, maturity or app restriction without Reddit evidence.

## Runtime behavior

- Access tokens stay in backend memory and refresh before the reported expiry. Concurrent callers share renewal; abandoning one caller does not cancel other callers. The last departing caller cancels upstream work.
- Each token/API request has a 15-second deadline covering headers and body. Identical concurrent GETs share work. Successful metadata is not stored by the API client; related-community and frontend comment caches remain bounded with short TTLs.
- `X-Ratelimit-*` and `Retry-After` pause subsequent requests. There is no automatic HTTP retry loop. Rejected credentials/tokens have a 60-second cooldown; expired/revoked user consent requires reconnection. Ordinary token expiry refreshes automatically.
- Safe errors distinguish missing setup, rejected credentials, expired consent, rejected access token, token-endpoint app denial, API content/app denial, an explicit network-security body, missing content, rate limits, malformed responses, timeouts and upstream failures. An ambiguous API 403 is not falsely diagnosed as a specific private/NSFW restriction.
- API/token origins are fixed. `REDDIT_BASE_URL` is intentionally ignored so backend bearer tokens cannot follow an environment-configured or user-supplied host. Redirects fail closed. Validated comment links are reduced to the subreddit/post endpoint, discarding arbitrary query parameters and slug paths.

See [the investigation and final audit](../issues/023-reddit-access-repair.md) for evidence and checks.
