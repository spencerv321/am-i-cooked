import { readFileSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

// Load .env file if it exists (local dev only — Railway sets env vars natively)
const __dirname = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dirname, '..', '.env')
if (existsSync(envPath)) {
  try {
    const envFile = readFileSync(envPath, 'utf-8')
    for (const line of envFile.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex === -1) continue
      const key = trimmed.slice(0, eqIndex)
      const value = trimmed.slice(eqIndex + 1)
      if (!process.env[key]) process.env[key] = value
    }
  } catch {}
}

// Opt-in: point a local server at the production DB (public Railway URL from .env).
// Off by default so `npm run dev` stays memory-only. Pair with
// ANALYTICS_EXCLUDE_IPS=::1,127.0.0.1 so local requests don't write analytics rows.
if (process.env.USE_PUBLIC_DB === '1' && !process.env.DATABASE_URL && process.env.DATABASE_PUBLIC_URL) {
  process.env.DATABASE_URL = process.env.DATABASE_PUBLIC_URL
  console.log('[db] USE_PUBLIC_DB=1 — connecting to the public Railway database')
}

// Now import everything else
const { default: express } = await import('express')
const { createAnalyzeRoute } = await import('./api.js')
const { createCompanyAnalyzeRoute } = await import('./companyApi.js')
const { listWatchJobs, runWatchJob, reactToWatchJob } = await import('./watch.js')
const { createWatchPageHandler } = await import('./watchPage.js')
const { Analytics } = await import('./analytics/tracker.js')
const { createPool, initDb, startReconnectLoop } = await import('./analytics/db.js')
const { analyticsMiddleware } = await import('./analytics/middleware.js')
const { createStatsRoutes } = await import('./analytics/routes.js')
const { addClient, sendSeed } = await import('./analytics/livefeed.js')
const { sharePageHandler, ogImageHandler, comparePageHandler, compareOgImageHandler, companySharePageHandler, companyOgImageHandler, watchOgImageHandler } = await import('./share.js')
const { createJobsIndexHandler } = await import('./jobsIndex.js')
const { createSeoPageHandler, createSeoStatusHandler, createSitemapHandler } = await import('./seo.js')

// Initialize database (falls back to in-memory if DATABASE_URL not set)
const pool = createPool()
const dbReady = await initDb(pool)
const tracker = new Analytics(dbReady ? pool : null)
if (pool && !dbReady) {
  console.warn('[analytics] Running in memory-only mode — retrying in the background')
  startReconnectLoop(pool, p => tracker.adoptPool(p))
}

const { default: cors } = await import('cors')

const app = express()
const PORT = process.env.PORT || 3001

// Railway runs behind a reverse proxy. Don't use req.ip for the visitor's address —
// it resolves to Railway's edge. Use getClientIp() from ./clientIp.js.
app.set('trust proxy', 1)

// CORS — only allow requests from our own domain (and localhost for dev)
app.use(cors({
  origin: [
    'https://amicooked.io',
    'https://www.amicooked.io',
    ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:5173', 'http://localhost:3001'] : []),
  ],
}))

app.use(express.json({ limit: '10kb' }))

// Analytics middleware — track page views before routes
app.use(analyticsMiddleware(tracker))

// Stats endpoints (token-protected)
const stats = createStatsRoutes(tracker)
app.get('/api/stats', stats.auth, stats.stats)
app.get('/api/stats/live', stats.auth, stats.live)
app.get('/api/stats/jobs', stats.auth, stats.jobs)
app.get('/api/stats/referrers', stats.auth, stats.referrers)
app.get('/api/stats/visitors', stats.auth, stats.visitors)
app.get('/api/stats/hourly', stats.auth, stats.hourly)
app.get('/api/stats/tones', stats.auth, stats.tones)
app.get('/api/stats/companies', stats.auth, stats.companies)
app.get('/api/stats/geo', stats.auth, stats.geo)

// Public endpoints — no auth
app.get('/api/count', stats.count)
app.get('/api/leaderboard', stats.leaderboard)
app.get('/api/company-leaderboard', stats.companyLeaderboard)
app.get('/api/trending', stats.trending)
app.post('/api/event', stats.event)
app.post('/api/subscribe', stats.subscribe)

// Live feed SSE — public, no auth
app.get('/api/live-feed', async (req, res) => {
  // Fetch recent job AND company analyses separately so company feed always has seed data
  const [recentJobs, recentCompanies] = await Promise.all([
    tracker.getRecentAnalyses(20, 'job'),
    tracker.getRecentAnalyses(5, 'company'),
  ])
  const recent = [...recentJobs, ...recentCompanies]
  const connected = addClient(req, res)
  if (connected && recent.length > 0) {
    sendSeed(res, recent)
  }
})

// Auth-protected event stats
app.get('/api/stats/events', stats.auth, stats.events)
app.get('/api/stats/scores', stats.auth, stats.scores)
app.get('/api/stats/score-trend', stats.auth, stats.scoreTrend)
app.get('/api/stats/day/:date', stats.auth, stats.dayBreakdown)
app.get('/api/stats/referrer-trend', stats.auth, stats.referrerTrend)
app.get('/api/stats/subscribers', stats.auth, stats.subscribers)

app.post('/api/analyze', createAnalyzeRoute(tracker))
app.post('/api/analyze-company', createCompanyAnalyzeRoute(tracker))

// "Watch AI do your job" prototype (page route is next to the static files below)
app.get('/api/watch', listWatchJobs)
app.post('/api/watch/:id/run', runWatchJob)
app.post('/api/watch/:id/react', reactToWatchJob)

// Dashboard — standalone HTML, read once at startup
const dashPath = resolve(__dirname, 'dashboard.html')
const dashHtml = existsSync(dashPath) ? readFileSync(dashPath, 'utf-8') : null
if (dashHtml) {
  app.get('/dash', (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.type('html').send(dashHtml)
  })
}

// Share card routes — MUST be before static/catch-all
app.get('/r/:title/:score/:status', sharePageHandler)
app.get('/c/:title1/:score1/:status1/vs/:title2/:score2/:status2', comparePageHandler)
app.get('/company/:name/:score/:status', companySharePageHandler)
app.get('/api/og/compare', compareOgImageHandler)
app.get('/api/og/watch', watchOgImageHandler)
app.get('/api/og/company', async (req, res) => {
  const score = Number(req.query.score) || 0
  req.percentile = await tracker.getPercentile(score, 'company').catch(() => null)
  companyOgImageHandler(req, res)
})
app.get('/api/og', async (req, res) => {
  const score = Number(req.query.score) || 0
  req.percentile = await tracker.getPercentile(score, 'job').catch(() => null)
  ogImageHandler(req, res)
})

// SEO job pages — MUST be before static/catch-all
// /sitemap.xml goes first to override the static file in public/
if (pool) {
  app.get('/sitemap.xml', createSitemapHandler(pool))
  app.get('/api/seo-status/:slug', createSeoStatusHandler(pool))
  app.get('/jobs', createJobsIndexHandler(pool))
  app.get('/jobs/:slug', createSeoPageHandler(pool))
}

// Serve static build if dist/ exists (production)
const distPath = resolve(__dirname, '..', 'dist')
if (existsSync(distPath)) {
  app.get(['/watch', '/watch/:job'], createWatchPageHandler(readFileSync(resolve(distPath, 'index.html'), 'utf-8')))
  app.use(express.static(distPath))
  app.get('/{*splat}', (req, res) => {
    res.sendFile(resolve(distPath, 'index.html'))
  })
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
