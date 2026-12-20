# Am I Cooked? — Project Reference

## Project Overview

**Am I Cooked?** is a viral web app that scores how likely AI is to disrupt any job or company. Users enter a job title or company name, and Claude analyzes it to produce a score from 0 (Raw — AI can't touch you) to 100 (Fully Cooked — AI is already doing your job), plus a timeline, task breakdown, hot take, and TLDR.

- **Live at:** https://amicooked.io
- **Built by:** @spencervail
- **Current state:** v2.1 — core app complete and stable, analytics + leaderboard + live feed all working, deployed on Railway. Company analysis mode shipped. Decomposition scoring system shipped. Migrated to Sonnet 4.6 / Haiku 4.5 with prompt caching; Trending Now shipped; tone system and email capture UI removed. **Sept 2026: `PLAN-2026-09.md` is the active roadmap** — Sessions A (measurement + cost hygiene) and B (title response cache, trending fix) done; C (share moment rebuild + leaderboard hygiene) next.
- **Traffic profile:** Viral spikes from social sharing; baseline traffic between spikes. Record day: 2,823 analyses (Feb 28, 2026). As of Sept 2026 the baseline is ~30 real uniques and ~9 analyses/day with no spike since March.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 7, Tailwind CSS 4 (PostCSS plugin) |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL (Railway-hosted) |
| AI | Anthropic Claude API (Sonnet 4.6 primary, Haiku 4.5 fallback, prompt caching) |
| OG Images | Satori + @resvg/resvg-js (server-side SVG → PNG) |
| Fonts | Inter (Bold/Black) for OG images, Google Fonts for web (Inter + JetBrains Mono) |
| Deployment | Railway (auto-deploys from `main` branch) |
| Package Manager | npm |
| Module System | ESM (`"type": "module"` in package.json) |

## Architecture Decisions

### Why Prompt Extraction (`server/prompt.js`)
The `SYSTEM_PROMPT` lives in its own module rather than inline in `api.js`. This is because `api.js` has side effects (a `setInterval` for rate limit pruning) that execute on import. The rescore script and any future scripts need the prompt without triggering those side effects.

### Decomposition Scoring System (`server/scoring.js`)
Job scoring no longer asks Claude for a single holistic number. Instead:
1. Claude returns 6 task-dimension percentages (must sum to ~100%)
2. `server/scoring.js` computes the final score using Formula J (non-linear dampening)

**6 dimensions:**
- `routine_data_text` — weight 0.95
- `structured_rule_analysis` — weight 0.62
- `content_creation` — weight 0.85
- `novel_problem_solving` — weight 0.18
- `physical_and_environmental` — protection factor
- `interpersonal_emotional` — protection factor × 0.65

**Formula J:**
```
cog_vulnerability = weighted sum of first 4 dims
protection_factor = physical + interpersonal × 0.65
effective_protection = protection_factor ^ 1.4   (non-linear)
final_score = cog_vulnerability × (1 - effective_protection × 0.95), scaled 0–100
```

This replaced holistic scoring because LLMs were clustering scores — score 67 alone accounted for 25% of all analyses. Decomposition forces differentiation.

**Critical vehicle operation rule:** Driving/vehicle operation is NOT `physical_and_environmental`. It's `routine_data_text` + `structured_rule_analysis` because autonomous vehicles make driving an AI-vulnerable skill.

### Title Response Cache (`server/api.js` → `seo_pages`)
Shipped 2026-09-12 (Session B). `/api/analyze` first looks up `slugify(title)` in `seo_pages`; on a hit it returns the stored `analysis_json` (with `cached: true` and a fresh percentile) in ~100ms instead of an ~11s Claude call. Rules:
- **Personalized requests (with `description`) always bypass the cache.**
- **`CACHE_REGEN_RATE`** (default 0.10) of cached-title requests still go to Claude and **overwrite** the existing `seo_pages` row, so cached pages drift toward the current model/prompt. Regen only ever `UPDATE`s — the analyze route never inserts into `seo_pages`. (`/jobs/:slug` generates on demand, but only for titles in `curatedJobs.js`.)
- Cache hits still write an `analyses` row, broadcast to the live feed, and count toward the per-IP rate limit — but **not** toward the global per-minute/daily caps, which exist to bound Claude spend.
- Each hit records a `cached_analyze` event; the dashboard's "Response Cache" section shows hit rate. Server logs `[cache] hit slug=…` / `[cache] regen slug=…`.
- Frontend (`src/lib/api.js`) holds the loading state for ≥1.4s on cached responses so the result doesn't flash in.

Motivation: the top 20 titles were ~30% of all analyses ("plumber": 166), each a fresh identical call. Pages seeded in March by Sonnet 4 can score differently from live Sonnet 4.6 (plumber: 20 vs 11) until regen or a reseed refreshes them.

### Company Analysis Mode (`server/companyApi.js` + `server/companyPrompt.js`)
A second analysis type — users can enter a company name instead of a job title. Companies get a 5-dimensional disruption score with now/2028 projections:

1. **Product Disruption** — `score_now`, `score_2028`
2. **Headcount Vulnerability** — `score_now`, `score_2028`
3. **Moat Erosion** — `score_now`, `score_2028`
4. **Business Model Risk** — `score_now`, `score_2028`
5. **Market Viability** — `score_now`, `score_2028`

Response also includes: `overall_score`, `overall_status`, `hot_take`, `summary`, `what_would_kill_it`, `what_keeps_it_alive`, `ai_adaptation_signals`, `timeline`, `timeline_detail`.

Company analyses are stored in the `analyses` table with `type='company'`.

### "Watch AI do your job" (live since 2026-12-19, not yet validated)
`/watch` and `/watch/:job`: Claude does one fixed, hand-written task per job live, then the viewer votes "cooked" or "not even close". Kept apart from the main app: `src/main.jsx` lazy-loads `src/watch/` by path. `server/watchJobs.js` holds the 10 jobs, prompts and model choice; `server/watch.js` streams newline-delimited JSON from `POST /api/watch/:id/run` (known ids only, shares the rate limits and global cap) and takes votes at `POST /api/watch/:id/react`. **Votes are in memory and reset on restart**; each is also logged as a `[watch]` line. No dashboard section yet. `server/watchPage.js` swaps the title and preview tags into the built `index.html`; the preview image is `/api/og/watch?job=`. Uses Haiku 5.5 with thinking on: turning thinking off broke the arithmetic. Read outputs with `node scripts/test-watch.js --out=<dir>` (about 1 cent for all 10).

### App Mode System
`App.jsx` now has a `mode` state: `'job' | 'compare' | 'company'`. App states expanded to include `'company-loading'` and `'company-result'`. URL params: `?job=` (job mode), `?friend=&score=` (shared-link landing), `?company=` (company mode), `?compare=` (compare mode).

A dismissible launch banner ("Is your company cooked?") appears at the top for the Company Cooked feature launch.

### Leaderboard Blended Formula
Leaderboard doesn't use plain `AVG(score)`. It uses a 70/30 blend:
- **Most Cooked:** `AVG(score) * 0.7 + MAX(score) * 0.3` — rewards high outlier scores
- **Least Cooked:** `AVG(score) * 0.7 + MIN(score) * 0.3` — rewards low outlier scores
- Minimum 3 analyses required for leaderboard eligibility

### Score Distribution Design
The SYSTEM_PROMPT has carefully aligned score ranges, 10 calibration anchors (firefighter ~8 through data entry clerk ~93), and 5 anti-clustering rules to prevent Claude from bunching scores around the middle. The decomposition model further enforces differentiation by computing scores from 6 independent dimensions rather than asking Claude to name a number.

**Score → Status mapping (used everywhere):**
| Range | Status | Emoji |
|-------|--------|-------|
| 0-20 | Raw | 🧊 |
| 21-40 | Medium Rare | 🥩 |
| 41-60 | Medium | 🍳 |
| 61-80 | Well Done | 🔥 |
| 81-100 | Fully Cooked | 💀 |

### Share Flow (OG Cards)
Share URLs:
- Jobs: `/r/:title/:score/:status` — bots get OG HTML, humans get 302 to `/?friend=title&score=N`, which shows the sharer's ticket and an empty job input (`FriendLanding.jsx`). Don't send them to `?job=`: that runs the sharer's job and calls it "Your Score"
- Companies: `/company/:name/:score/:status` — bots get OG HTML, humans get 302 to `/?company=name`
- Compare: `/c/:t1/:s1/:st1/vs/:t2/:s2/:st2` — same bot/human split

**Job share image = kitchen ticket** (`server/ticketImage.js`): the result printed as an order slip with a stamped status, one fixed joke per status (`TICKET_COPY` in `shared/ticketCopy.js`), and burn marks for Fully Cooked. The status comes from the score, not the URL. The compare, company and watch images still use the older dark design. The design is deliberately tongue in cheek; keep it that way. The job result page (`src/components/Ticket.jsx`) is the same ticket in full: hot take = "Chef's note", at-risk tasks = "86'd or running low", safe tasks = "Still on the menu". `tldr` is still returned and shown on `/jobs/` pages but not on the ticket. Bump `&v=N` in `share.js` and `seo.js` when it changes.

### Analytics Architecture
Analytics uses a dual-mode system: PostgreSQL when `DATABASE_URL` is set, in-memory fallback when it's not (local dev). All DB writes are fire-and-forget (`.catch()` only) to avoid blocking the request. Active visitors are always tracked in-memory with a 5-minute TTL.

**Page-view definition changed 2026-09-12.** `middleware.js` now skips all `/api/*` paths (previously `/api/count`, `/api/trending`, `/api/leaderboard` XHRs each counted as a page view, ~3× inflation per visit) and stops recording an IP after `PAGE_VIEW_DAILY_CAP` (default 40) views in a day. The cap exists because crawlers with browser-like UAs were producing 500+ views/day from one IP with zero analyses (Sept 2026: 95% of daily views from one Brazilian source; lifetime geo shows BR 44%, which is that bot). Page-view, geo, and referrer numbers before this date are inflated; `api_calls` and events were never affected.

### Visitor address (`server/clientIp.js`)
Fixed Dec 2026. Railway sends `X-Forwarded-For: <visitor>, <edge>`, so `req.ip` with `trust proxy: 1` is Railway's **edge**. From ~2026-06-08 every visitor collapsed into ~75 shared addresses: strangers shared the 10/min and 50/day limits, and uniques, geo, and (from Sept, via the 40/day cap) page views are wrong for June–Dec 2026. The "Brazil bot" conclusion from Sept 2026 is probably wrong too. Analyses and event counts were never affected. Use `getClientIp(req)`, which reads `X-Real-IP` (Railway overwrites client-sent values). A `[ip]` warning in the logs means Railway changed the headers again.

### Public lists are allowlisted (`server/curatedJobs.js`)
Job leaderboards, the live feed, Trending, the sitemap and `/jobs/:slug` only show titles in `SEED_JOBS`/`EXTRA_JOBS`; add a title there to make it eligible. Companies can't be allowlisted, so they use a whole-word blocklist. Don't gate on the `seo_pages` table: before Dec 2026 any `/jobs/<anything>` URL made an uncapped Claude call and a permanent row, so it holds junk. Uncurated slugs now redirect people to `/?job=` and 404 for crawlers.

### Rate Limiting
Four layers of protection:
1. **Per-IP per-minute:** 10 requests per 60-second window (in-memory Map)
2. **Per-IP daily:** 50 analyses/day (configurable via `API_IP_DAILY_CAP`). Added Sept 2026 as insurance — the per-minute limit alone allows 14,400/day. Heaviest real visitor post-June was ~80 in a day. A busy corporate NAT during a spike could trip it; raise the env var if so.
3. **Global per-minute:** 120 API calls/minute (configurable via `API_MINUTE_CAP`)
4. **Global daily:** 25,000 API calls/day (configurable via `API_DAILY_CAP`)

Rate limiting applies to both `/api/analyze` and `/api/analyze-company` (shared counters). `checkRateLimit()` returns `null | 'minute' | 'day'`; messages live in `RATE_LIMIT_MESSAGES`. Layers 1–2 apply to cached responses too; layers 3–4 only to requests that reach Claude.

### Share Link Attribution (`?ref=`)
Share URLs include a `?ref=` query parameter to cut through "dark social" — when users paste links in DMs, texts, or group chats, the browser's Referer header is stripped, making everything look like "direct" traffic. The `?ref=` param survives and tells us where the share originated.

**Ref values → source names:**
| `?ref=` value | Mapped source | Origin |
|---------------|--------------|--------|
| `twitter` | `twitter/x` | X/Twitter share button |
| `linkedin` | `linkedin` | LinkedIn share button |
| `copy` | `shared-link` | Copy link button |
| `native` | `shared-link` | Native OS share |

The `refSource` from `?ref=` takes priority over the Referer header in `middleware.js`. Unknown ref values are stored as `ref:<value>`.

### Model Configuration
API calls try Sonnet 4.6 first (`claude-sonnet-4-6`). On 529/503 (overloaded), retry once after 2s, then fall back to Haiku 4.5 (`claude-haiku-4-5`). All calls run with `thinking: {type: 'disabled'}` and `output_config: {effort: 'low'}` — Sonnet 4.6 defaults to effort `high`, which would silently raise latency and cost for this short structured-JSON workload. The `effort` param is omitted on the Haiku fallback (unsupported there — would 400). `buildModelParams()` and `cachedSystem()` in `server/api.js` centralize this; `seo.js` mirrors them inline to stay decoupled from `api.js` side effects.

**Prompt caching:** both system prompts are sent with `cache_control: {type: 'ephemeral', ttl: '1h'}` — cache reads bill at ~0.1× input price, 1h writes at 2×. Verified 2026-09-12: the ~1,650-token job prompt DOES cache on Sonnet 4.6 (the earlier "2,048 minimum" note was wrong). The 1h TTL matters because at ~10 analyses/day the default 5m TTL expired between nearly every call, so every request paid a cache write and never got a read. Every analysis logs a `[usage]` line (`logUsage()` in `api.js`) with `cache_write`/`cache_read`/`out` tokens and latency — grep Railway logs for it to check the hit rate.

**Latency (measured 2026-09-12):** job analysis ~11–12s (~560 output tokens), company analysis was ~40s at ~1,900 output tokens. Company prompt was trimmed to 2-sentence fields with `max_tokens: 1400` targeting ~1K output tokens. Output tokens dominate — prompt cache hits don't change latency.

**Migration rule:** scripts (`rescore.js`, `seed-seo.js`, `test-scores.js`) must use the SAME model + thinking/effort params as production, or their score distributions won't match what users see.

## File Structure

```
am-i-cooked/
├── CLAUDE.md                    # This file — project reference
├── package.json                 # ESM, scripts: dev/build/start
├── vite.config.js               # Dev port 5173, proxy /api → localhost:3001
├── postcss.config.js            # Tailwind v4 PostCSS plugin
├── eslint.config.js             # Flat config, React hooks/refresh plugins
├── index.html                   # SPA entry, full SEO/OG tags, schema.org markup
├── .env.example                 # Template for env vars
├── .gitignore
│
├── public/
│   ├── og-image.png             # Static fallback OG image
│   ├── robots.txt               # Allow all, points to sitemap
│   ├── sitemap.xml              # Static sitemap fallback (overridden by dynamic /sitemap.xml route in production)
│   └── llms.txt                 # LLM-readable project description for AI discovery
│
├── server/
│   ├── index.js                 # Express app, route wiring, DB init, SSE endpoint
│   ├── api.js                   # POST /api/analyze — rate limiting, model fallback, shared model params
│   ├── clientIp.js              # getClientIp() — the ONLY way to get a visitor's address (not req.ip)
│   ├── curatedJobs.js           # SEED_JOBS + extras; isPublicTitle() gates every public list
│   ├── bot-detection.js         # Shared isBot() — used by middleware.js and share.js
│   ├── prompt.js                # SYSTEM_PROMPT for jobs (shared, side-effect-free)
│   ├── scoring.js               # Formula J — computes job score from 6 dimension percentages
│   ├── companyApi.js            # POST /api/analyze-company — company analysis endpoint
│   ├── companyPrompt.js         # COMPANY_SYSTEM_PROMPT — 5-dimensional company scoring
│   ├── share.js                 # OG image generation (satori+resvg), share page handler, bot detection
│   ├── ticketImage.js           # Kitchen-ticket markup for the job share image (rendered by share.js)
│   ├── jobsIndex.js             # /jobs "The Menu" — every published job page, grouped by status; scores recomputed from dimensions
│   ├── seo.js                   # SEO job pages — server-rendered /jobs/:slug, sitemap, loading page
│   ├── dashboard.html           # Self-contained analytics dashboard (standalone HTML with login)
│   ├── emoji/                   # Twemoji SVGs for OG images; a new emoji in share.js needs a file + EMOJI_FILES entry
│   ├── fonts/
│   │   ├── Inter-Bold.ttf       # For OG image rendering
│   │   ├── Inter-Black.ttf      # For OG image rendering
│   │   └── GeistMono-Bold.ttf   # Ticket text (OFL, license alongside)
│   └── analytics/
│       ├── db.js                # createPool, initDb (schema creation + migrations)
│       ├── tracker.js           # Analytics class — recording + querying (all analytics logic)
│       ├── middleware.js         # Page view tracking middleware (skips bots, static, excluded IPs)
│       ├── routes.js            # Stats API endpoints (auth-protected + public)
│       └── livefeed.js          # SSE broadcast system for live analysis feed
│
├── PLAN-2026-09.md              # Sept 2026 data-driven improvement plan (state, triage, ranked items, sessions A/B/C)
│
├── scripts/
│   ├── rescore.js               # One-time rescore of leaderboard entries (dry-run by default)
│   ├── seed-seo.js              # Seed SEO job pages with ~130 common titles (dry-run by default)
│   ├── stats.js                 # CLI analytics viewer (dashboard/live/jobs/watch)
│   ├── test-scores.js           # Score distribution test — 20 sample jobs, clustering check (live API)
│   ├── analyze-scores.js        # Score histogram + clustering check from the DB (--since, --version filters)
│   ├── generate-assets.py       # Generates static OG image + favicon PNGs
│   ├── lib/env.js               # loadEnv() — manual .env parse + DATABASE_PUBLIC_URL → DATABASE_URL
│   └── research/                # Historical Formula J R&D scripts (old model IDs, don't expect current output)
│
├── tests/                       # Vitest suites (npm test)
│   ├── jobs-index.test.js       # /jobs menu: curated only, ordering, capitals, DB failure
│   ├── seo-titles.test.js       # Job page names keep acronyms capitalised
│   ├── scoring.test.js          # Formula J golden values + validateDimensions
│   ├── status-alignment.test.js # Cross-module status boundary agreement
│   ├── client-ip.test.js        # Visitor address resolution behind Railway
│   ├── curated-jobs.test.js     # Public-list allowlist + company blocklist
│   ├── ticket-image.test.js     # Ticket share image renders for every status and odd titles
│   ├── share-text.test.js       # a/an and wording in share messages
│   └── share-sanitize.test.js   # Share page input sanitization
│
├── shared/ticketCopy.js         # Ticket jokes + ink colors, imported by both server and frontend
│
├── src/
│   ├── main.jsx                 # React entry point (StrictMode + ErrorBoundary)
│   ├── App.jsx                  # Root component, mode ('job'|'compare'|'company') + state machine
│   ├── index.css                # Tailwind imports, custom theme, animations, score effects
│   ├── components/
│   │   ├── InputSection.jsx     # Job/company input, JobCounter, leaderboard button
│   │   ├── ErrorBoundary.jsx    # Top-level error boundary (on-brand crash screen + reload)
│   │   ├── TrendingChips.jsx    # "Trending today" chip strip on idle job view (hides if <3 titles)
│   │   ├── LoadingState.jsx     # Rotating quips with cooking animation
│   │   ├── ResultCard.jsx       # Job result: Ticket + share buttons
│   │   ├── Ticket.jsx           # Job result as a kitchen ticket (prints, counts up, gets stamped)
│   │   ├── CompareResult.jsx    # Side-by-side job comparison result
│   │   ├── CompanyResultCard.jsx # Company analysis result with 5-dimension breakdown
│   │   ├── DimensionCard.jsx    # One company dimension — now/2028 scores, expandable analysis
│   │   ├── ScoreDisplay.jsx     # Animated score counter, confetti (≥90), shake (≥70), frost (≤19)
│   │   ├── StatusBadge.jsx      # Colored status pill (e.g., "🔥 WELL DONE")
│   │   ├── HotTake.jsx          # Blockquote one-liner (company result only)
│   │   ├── ActionButtons.jsx    # Share (clipboard/native), X, LinkedIn, try again, leaderboard link
│   │   ├── CompanyActionButtons.jsx # Share buttons for company analysis
│   │   ├── Leaderboard.jsx      # 3-tab leaderboard (Most Cooked, Least Cooked, Most Popular)
│   │   ├── LiveFeed.jsx         # SSE-powered real-time analysis ticker
│   │   └── Footer.jsx           # "Powered by Claude · Built by @spencervail"
│   ├── hooks/
│   │   ├── useShareTicket.js    # Share/copy a job result; used by both share buttons
│   │   └── useScoreAnimation.js # requestAnimationFrame counter with cubic-out easing (2s)
│   ├── lib/
│   │   ├── api.js               # trackEvent, fetchLeaderboard, fetchTrending, analyzeJob, analyzeCompany
│   │   ├── confetti.js          # Confetti bursts for scores ≥90
│   │   └── shareText.js         # Share URL builders, clipboard, native share (jobs + companies + challenge)
│   └── constants/
│       └── loadingQuips.js      # 12 rotating loading messages
│
├── Company Cooked/              # Planning/research material (not deployed code)
│   └── files/
│       ├── company-cooked-prd.md
│       ├── company-cooked-validation.md
│       └── company-cooked-prompt-draft.md
│
└── am-i-cooked-prd.md           # Original PRD (v1/v1.5/v2/v3+ feature plans, historical reference)
```

## API Endpoints

### Public (no auth)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/analyze` | Analyze a job title. Body: `{ jobTitle, description? }`. Returns full analysis JSON; `cached: true` when served from `seo_pages`. |
| POST | `/api/analyze-company` | Analyze a company. Body: `{ companyName }`. Returns 5-dimension company analysis JSON. |
| GET | `/api/count` | Total analyses count (30s cache). Returns `{ count }`. |
| GET | `/api/leaderboard` | Job leaderboard (5min cache). Returns `{ most_cooked, least_cooked, most_popular }`. |
| GET | `/api/company-leaderboard` | Company leaderboard (5min cache). Returns `{ most_disrupted, most_resilient, most_analyzed }`. |
| GET | `/api/trending` | Last 7 days' most-analyzed **curated** jobs (must exist in `seo_pages`; ≥1 analysis; 5min server memo + cache header). Returns `{ trending }`. Was today-only/≥2 until Sept 2026 — it almost never rendered. |
| POST | `/api/event` | Fire-and-forget click tracking. Body: `{ action }`. Returns 204. |
| POST | `/api/subscribe` | Email capture. Body: `{ email, jobTitle, score, type?, source? }`. Returns `{ success }`. UI removed (near-zero conversion); endpoint + data retained. |
| GET | `/api/live-feed` | SSE stream. Events: `seed` (recent jobs + companies on connect), `analysis` (real-time new analyses). |
| GET | `/r/:title/:score/:status` | Job share page — bots get OG HTML, humans get 302 redirect. |
| GET | `/company/:name/:score/:status` | Company share page — bots get OG HTML, humans get 302 redirect. |
| GET | `/c/:t1/:s1/:st1/vs/:t2/:s2/:st2` | Compare share page — bots get OG HTML, humans get 302 redirect. |
| GET | `/api/og?title=&score=&status=` | Dynamic OG image PNG for jobs (7-day cache). |
| GET | `/api/og/compare?title1=&score1=&...` | Compare OG image PNG (7-day cache). |
| GET | `/api/og/company?name=&score=&status=` | Company OG image PNG (7-day cache). |
| GET | `/jobs` | "The Menu": links every curated job page, grouped by status, with a filter box that also submits to `/?job=` (1-hour server cache). |
| GET | `/jobs/:slug` | SEO job page — full server-rendered HTML with analysis (cached). Loading page if not yet generated. |
| GET | `/api/seo-status/:slug` | Polling endpoint for SEO loading page. Returns `{ ready: true/false }`. |
| GET | `/sitemap.xml` | Dynamic sitemap with all SEO job pages (1-hour cache). Overrides static file. |

### Auth-Protected (Bearer token via `ANALYTICS_TOKEN`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/stats` | Full analytics dashboard data |
| GET | `/api/stats/live` | Active visitor count + peak |
| GET | `/api/stats/jobs` | Top job titles (`?period=today\|all&limit=20`) |
| GET | `/api/stats/referrers` | Referrer sources (`?period=today\|all`) |
| GET | `/api/stats/visitors` | Per-visitor engagement stats |
| GET | `/api/stats/hourly` | Hour-by-hour analysis trend (`?hours=24`) |
| GET | `/api/stats/tones` | Tone/vibe usage distribution |
| GET | `/api/stats/events` | Button click event stats (`?period=today\|all`) |
| GET | `/api/stats/scores` | Score distribution histogram + avg/median |
| GET | `/api/stats/score-trend` | Daily average score over last 14 days |
| GET | `/api/stats/day/:date` | Single-day drill-down (referrers, jobs, events, stats) |
| GET | `/api/stats/referrer-trend` | Top referrer sources over last 14 days |
| GET | `/api/stats/companies` | Top company searches (`?period=today\|all&limit=20`) |
| GET | `/api/stats/subscribers` | Email subscriber stats (total, today, top titles) |
| GET | `/api/stats/geo` | Visitor geography — countries + US states (`?period=today\|all`) |

### Dashboard
| Path | Description |
|------|-------------|
| `/dash` | Self-contained analytics dashboard HTML (login with ANALYTICS_TOKEN) |

## Database Schema

**Tables:**
- `daily_stats` — date (PK), page_views, unique_ips (TEXT[]), api_calls, peak_active
- `job_titles` — id, date, title, count (UNIQUE: date+title)
- `analyses` — id, created_at, date, title, score, tone, visitor_hash, **type** ('job'|'company'), **scoring_version**
- `referrers` — id, date, source, count (UNIQUE: date+source)
- `events` — id, date, action, count (UNIQUE: date+action)
- `analytics_meta` — key (PK), value (stores tracking_since)
- `seo_pages` — id, slug (UNIQUE), title, analysis_json, score, status, generated_at
- `geo_stats` — id, date, country, region, count (UNIQUE: date+country+region)
- `email_subscribers` — id, email, job_title, score, type, source, subscribed_at (UNIQUE: email+job_title)

**Indexes:**
- `idx_referrers_date` on referrers(date)
- `idx_analyses_created_at` on analyses(created_at)
- `idx_seo_pages_slug` on seo_pages(slug)
- `idx_geo_stats_date` on geo_stats(date)
- `idx_email_subscribers_email` on email_subscribers(email)

**Notable:** The `analyses` table stores both job and company analyses, distinguished by the `type` column. Analytics queries filter by type. Rescore entries use `tone='rescore'` and `visitor_hash='rescore-script'` for traceability.

**Visitor hash caveat:** `trust proxy` was enabled mid-day on Feb 28, 2026 (`cafe012`), during the viral spike. Before that, every visitor arrived as Railway's proxy IP, so hash `0d10114c…` (1,499 rows) and `null` (519 rows) on Feb 28, plus several 100–270-row hashes on Mar 1, are **thousands of real people sharing a few edge IPs — not scrapers**. Don't filter or cap them; they're the best data in the table. `/api/stats/visitors` "top users" is dominated by these and is not meaningful for that period.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes (prod) | Claude API key for job/company analysis |
| `DATABASE_URL` | Yes (prod) | PostgreSQL connection string. Set automatically on Railway. |
| `PORT` | No | Server port (default: 3001) |
| `ANALYTICS_TOKEN` | Yes (prod) | Bearer token for /api/stats endpoints and /dash login |
| `ANALYTICS_URL` | No | Base URL for stats CLI script (default: https://amicooked.io) |
| `ANALYTICS_SALT` | No | Salt for IP hashing (default: 'am-i-cooked-default-salt') |
| `ANALYTICS_EXCLUDE_IPS` | No | Comma-separated IPs to exclude from analytics (owner traffic) |
| `API_DAILY_CAP` | No | Max API calls per day (default: 25000) |
| `API_MINUTE_CAP` | No | Max API calls per minute (default: 120) |
| `API_IP_DAILY_CAP` | No | Max analyses per IP per day (default: 50) |
| `CACHE_REGEN_RATE` | No | Fraction of cached-title requests that regenerate via Claude and refresh `seo_pages` (default: 0.10) |
| `USE_PUBLIC_DB` | No | Local only: `1` makes the server use `DATABASE_PUBLIC_URL` from `.env`. Pair with `ANALYTICS_EXCLUDE_IPS=::1,127.0.0.1`. |
| `PAGE_VIEW_DAILY_CAP` | No | Page views per IP per day before analytics stops recording that IP (default: 40) |
| `NODE_ENV` | No | Set to 'production' on Railway (restricts CORS origins) |

**Important:** The local `.env` contains `DATABASE_PUBLIC_URL` (the `crossover.proxy.rlwy.net:27209` URL; gitignored). `scripts/lib/env.js` → `loadEnv()` parses `.env` and maps it to `DATABASE_URL` when that's unset, so DB scripts (`rescore.js`, `seed-seo.js`, `analyze-scores.js`) run locally with no inline URL:
```bash
node scripts/analyze-scores.js --since=2026-06-12 --version=2
```
`DATABASE_URL` itself is only set on Railway (internal hostname).

The **internal** Railway URL (`postgres.railway.internal:5432`) does NOT resolve outside Railway's network.

## Development

### Local Setup
```bash
npm install
cp .env.example .env    # Add your ANTHROPIC_API_KEY and ANALYTICS_TOKEN
npm run dev             # Starts both Vite (5173) and Express (3001) via concurrently
```

Vite proxies `/api` requests to `localhost:3001` automatically.

### Scripts
```bash
# Analytics CLI
node scripts/stats.js                    # Full dashboard
node scripts/stats.js live               # Active visitors
node scripts/stats.js jobs --period all  # All-time top jobs
node scripts/stats.js watch              # Live polling (5s interval)

# Rescore leaderboard entries
node scripts/rescore.js                              # Dry run
node scripts/rescore.js --execute                    # Actually rescore
node scripts/rescore.js --execute --limit 5          # Rescore first 5 only
# Note: requires DATABASE_URL and ANTHROPIC_API_KEY

# Seed SEO job pages
node scripts/seed-seo.js                             # Dry run (shows what would be generated)
node scripts/seed-seo.js --execute                   # Generate all ~100 pages
node scripts/seed-seo.js --execute --limit 10        # Generate first 10 only
# Note: requires DATABASE_URL and ANTHROPIC_API_KEY

# Score distribution test (requires ANTHROPIC_API_KEY)
node scripts/test-scores.js              # Run 20 sample jobs, check distribution + clustering

# Score histogram from the DB (reads DATABASE_PUBLIC_URL from .env)
node scripts/analyze-scores.js --since=2026-06-12 --version=2   # post-migration Formula J rows only

# Unit tests (no API key needed — pure functions only)
npm test                                 # Vitest: Formula J, boundary alignment, share sanitization
```

### Build & Deploy
```bash
npm run build    # Vite builds to dist/
npm start        # Runs server/index.js (serves dist/ in production)
```
Railway auto-deploys on push to `main`. The build command is `npm run build` and the start command is `npm start`.

## Tone System (REMOVED)

The tone system (`chaos_agent`, `corporate_shill`, `michael_scott`) was fully removed: the UI selector in commit `2eb8d67` (usage was <1%), and the server-side `TONE_MODIFIERS` + API handling during the Sonnet 4.6 migration (the API surface was dead but still reachable by hand-crafted POSTs). The modifier strings live in git history if tones ever return.

The `analyses.tone` column and `/api/stats/tones` endpoint remain — historical rows reference them, and the rescore script writes `tone='rescore'` as a tag.

## Valid Event Actions

The event tracking system only accepts these actions (anything else is silently dropped):
```
share_primary (button below the ticket), share_ticket_top (button by the stamp), share_twitter, share_linkedin, try_again,
view_leaderboard, leaderboard_tab, leaderboard_job_click,
compare_submit, compare_share_primary, compare_share_twitter, compare_share_linkedin,
sticky_cta_* (retired Dec 2026 — UI removed, 1 click in 1,626 impressions; kept for history):
sticky_cta_impression, sticky_cta_dismiss, sticky_cta_autodismiss,
sticky_cta_share, sticky_cta_twitter, sticky_cta_linkedin,
seo_page_view, seo_page_cta_click, seo_page_related_click,
email_capture_submit,
company_analyze, company_share_primary, company_share_twitter, company_share_linkedin,
company_try_again, company_dimension_expand, company_crosslink_job,
launch_banner_click,
trending_impression, trending_click,
personalized_analyze,
arewecooked_banner_click, arewecooked_footer_click,
cached_analyze,
watch_start, watch_complete, watch_vote_cooked, watch_vote_not_close, watch_share, watch_home_click,
friend_landing_view, friend_landing_submit, friend_landing_see_job,
jobs_index_view, jobs_index_job_click, jobs_index_submit
```

## New Feature Analytics Checklist

Every new user-facing feature must ship with analytics instrumentation. This is standard operating procedure — don't merge a feature without completing all four items:

1. **Frontend event tracking** — Add `trackEvent()` calls in the relevant React components for key user interactions (clicks, submissions, tab switches, etc.)

2. **Backend action whitelist** — Add the new action string(s) to the `validActions` Set in `server/analytics/tracker.js`. Actions not in the whitelist are silently dropped.

3. **Dashboard section** — Add a dedicated section in `server/dashboard.html` with stat cards and/or a funnel visualization. Follow the existing pattern: fetch data in `refreshAll()`, render in a dedicated `render*()` function.

4. **Day breakdown labels** — Add human-readable labels for the new event actions in both the events table and the day detail panel in `dashboard.html` (search for `EVENT_LABELS` or the event label mappings).

**Example:** When Company Mode shipped, it added `company_analyze`, `company_share_*`, `company_dimension_expand`, etc. → whitelist → Company Stats section → day breakdown labels.

## Known Bugs / Tech Debt

1. **In-memory rate limiting doesn't survive restarts.** Rate limit counters reset on deploy. Not a real problem at current scale but would need Redis or similar for a multi-instance setup.

2. **`unique_ips` stored as TEXT array in PostgreSQL.** This doesn't scale well — `array_append` with `ANY()` check is O(n). At high traffic, should switch to HyperLogLog or a separate table.

3. **Dashboard HTML is read once at startup.** Changes to `dashboard.html` require a server restart to take effect. Not hot-reloaded.

4. **Share URL encoding edge cases.** Job titles with special characters (slashes, hashes) could produce malformed share URLs. The `encodeURIComponent` calls handle most cases but haven't been exhaustively tested.

5. **No retry logic for DB writes.** All analytics DB writes are fire-and-forget with `.catch()`. If the DB has a momentary hiccup, those data points are silently lost.

6. **OG image cache is unbounded in practice.** The LRU cache has a MAX_CACHE of 500 entries, but there's no TTL. The same images are cached forever until evicted.

**Fixed (kept for history):** bot pattern duplication (consolidated into `server/bot-detection.js`), missing React error boundary (`src/components/ErrorBoundary.jsx`).

## What NOT to Do

1. **Do NOT import from `server/api.js` in scripts.** Use `server/prompt.js` instead. Importing `api.js` triggers side effects (setInterval for rate limit pruning, client initialization).

2. **Do NOT use the internal Railway DATABASE_URL locally.** `postgres.railway.internal` doesn't resolve outside Railway. Always use the public URL (`crossover.proxy.rlwy.net:27209`) when running scripts from your machine.

3. **Do NOT change the score ranges without updating ALL of these locations:**
   - `server/prompt.js` — SYSTEM_PROMPT scoring guidelines
   - `server/scoring.js` — Formula J computation and `scoreToStatus()` / `scoreToEmoji()`
   - `server/analytics/tracker.js` — `_scoreToStatus()` and `_scoreToEmoji()` methods
   - `server/share.js` — `scoreColor()` and `scoreEmoji()` functions
   - `src/components/Leaderboard.jsx` — `scoreColor()` and `statusPillColor()`
   - `src/components/LiveFeed.jsx` — `scoreColor()`
   - `src/components/StatusBadge.jsx` — `getStatusColor()`
   - `src/components/ScoreDisplay.jsx` — `getScoreColor()` (HSL-based, not lookup table)

   The prompt ranges, code boundaries, and colors must all stay aligned or scores will look wrong. The server-side trio (scoring.js / tracker.js / share.js) is now enforced by `tests/status-alignment.test.js` — run `npm test` after any boundary change; the frontend color functions still need manual updates.

4. **Do NOT add a state management library.** The app uses simple `useState` in App.jsx with a string state machine and a `mode` field. This is intentional and sufficient.

5. **Do NOT modify or delete existing `analyses` rows.** The leaderboard and scoring system relies on the full history. If you need to re-score, insert NEW rows (like the rescore script does) so old and new scores blend naturally via AVG.

6. **Do NOT skip the `--execute` flag on `rescore.js`.** It defaults to dry-run mode for safety. Always preview first.

7. **Do NOT use `import 'dotenv/config'` in scripts.** It doesn't reliably load all env vars. Use `loadEnv()` from `scripts/lib/env.js`.

8. **Do NOT register routes after the static file catch-all in `server/index.js`.** Share routes and API routes must come BEFORE `app.use(express.static(distPath))` and the `/{*splat}` catch-all, or they'll never match.

9. **Do NOT let the analyze route INSERT into `seo_pages`.** The response cache only reads existing rows and `UPDATE`s them on regen. Inserting user-typed titles would turn every joke query into an indexed `/jobs/` page and a sitemap entry.

10. **Do NOT ask Claude to return a single job score number directly.** The decomposition model requires Claude to return 6 dimension percentages. `server/scoring.js` computes the final score. Bypassing this would re-introduce clustering.

## V3 Plan (Next Up)

Previously planned V2 features are now complete: Compare Mode ✓, Sticky Share CTA ✓, SEO Job Pages ✓, Company Analysis ✓, Trending Now ✓.

Remaining deferred items:
- Response streaming — deliberately skipped: output is ~1K tokens of structured JSON revealed via staggered animation; revisit only if post-migration p95 latency exceeds ~8-10s during a spike
- V1.5 advanced inputs (years, education) — day-to-day description shipped; more optional fields = more friction
- LinkedIn PDF import — enormous friction, PDF parsing complexity, minimal shareability gain
- Embed widget — niche audience, screenshots already serve the purpose

## Session Notes

- **⚠️ PRE-MERGE GATE (Sonnet 4.6 migration):** before merging the migration branch to `main`, run `node scripts/test-scores.js` (needs `ANTHROPIC_API_KEY`). Gate: median shift ≤3 points vs the old distribution and all calibration anchors within band → keep `scoring_version=2`. Larger shift → bump writes to `scoring_version=3` and update percentile (`getPercentile`) + leaderboard queries to prefer v3 with v2 fallback (same pattern as the v1→v2 transition in `c8268f6`).
- **Node version:** v25.6.1 on dev machine
- **This machine loads modules very slowly from a cold cache:** `import('express')` measured at 9s, vitest ~30s+ to start, `git log -S` slow. Nothing is hung — wait for it. Second runs are fast.
- **Local server against prod DB:** the Browser-pane preview sandbox can't reach Railway's DB; run `USE_PUBLIC_DB=1 ANALYTICS_EXCLUDE_IPS='::1,127.0.0.1,::ffff:127.0.0.1' PORT=3002 node server/index.js` from a shell instead (`.claude/launch.json` carries the same env for the `server` config).
- **Bash tool double output:** The Claude Code Bash tool sometimes displays command output twice. This is a display artifact, not a real code issue. Ignore it.
- **Railway deploy:** Push to `main` triggers auto-deploy. No manual steps needed.
- **OG image testing:** Use `curl` with a bot user-agent to test share pages: `curl -A "Twitterbot" https://amicooked.io/r/plumber/8/raw`
