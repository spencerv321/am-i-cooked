// /jobs — every published job page on one restaurant menu, grouped by how cooked it is.
// The only page that links to all of /jobs/:slug, so it's how people browse them and
// how search engines reach them.
import { computeScore, scoreToStatus, scoreToEmoji, validateDimensions } from './scoring.js'
import { CURATED_TITLE_BY_SLUG } from './curatedJobs.js'
import { SITE_URL, escHtml } from './seo.js'
import { TICKET_COPY } from '../shared/ticketCopy.js'

// Keyed by status, most cooked first. Score boundaries stay in scoring.js.
const SECTIONS = {
  'Fully Cooked': 'Already on the pass. Careful, the plate is hot.',
  'Well Done': 'Smoke is normal at this stage.',
  'Medium': 'Could go either way. So could you.',
  'Medium Rare': 'Warm on the outside, still human in the middle.',
  'Raw': 'AI sent these back to the kitchen.',
}

// rows: { slug, dimensions } from seo_pages. Scores are recomputed like /jobs/:slug does,
// so the menu and the page it links to always agree.
export function buildMenu(rows) {
  const jobs = rows
    .filter(r => CURATED_TITLE_BY_SLUG.has(r.slug) && r.dimensions && validateDimensions(r.dimensions).valid)
    .map(r => ({ slug: r.slug, title: CURATED_TITLE_BY_SLUG.get(r.slug), score: computeScore(r.dimensions) }))
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
  return Object.keys(SECTIONS)
    .map(status => ({ status, jobs: jobs.filter(j => scoreToStatus(j.score) === status) }))
    .filter(section => section.jobs.length > 0)
}

const sectionId = status => status.toLowerCase().replace(/ /g, '-')

export function renderJobsIndex(menu) {
  const jobs = menu.flatMap(s => s.jobs)
  const pageTitle = `Will AI Replace Your Job? ${jobs.length} Jobs Ranked by AI Risk — Am I Cooked?`
  const description = `${jobs.length} jobs scored from 0 to 100 on how likely AI is to replace them, from ${jobs[0].title} (${jobs[0].score}) to ${jobs.at(-1).title} (${jobs.at(-1).score}). Find yours on the menu.`
  const url = `${SITE_URL}/jobs`

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Jobs ranked by AI disruption risk',
      numberOfItems: jobs.length,
      itemListElement: jobs.map((j, i) => ({ '@type': 'ListItem', position: i + 1, name: j.title, url: `${url}/${j.slug}` })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Am I Cooked?', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'All Jobs', item: url },
      ],
    },
  ]

  const nav = menu.map(s => `<a href="#${sectionId(s.status)}">${scoreToEmoji(s.jobs[0].score)} ${s.status} <span>${s.jobs.length}</span></a>`).join('\n      ')

  const sections = menu.map(s => `
    <section id="${sectionId(s.status)}">
      <h2 style="color:${TICKET_COPY[s.status].ink}">${scoreToEmoji(s.jobs[0].score)} ${s.status}</h2>
      <p class="note">${SECTIONS[s.status]}</p>
      <ul>
        ${s.jobs.map(j => `<li><a href="/jobs/${j.slug}"><span class="name">${escHtml(j.title)}</span><span class="dots"></span><b>${j.score}</b></a></li>`).join('\n        ')}
      </ul>
    </section>`).join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(pageTitle)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:title" content="The Menu: ${jobs.length} jobs ranked by how cooked they are">
<meta property="og:description" content="${escHtml(description)}">
<meta property="og:image" content="${SITE_URL}/og-image.png">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Am I Cooked?">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
${schema.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n')}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
  body { background: #0a0a0a; color: #1c1a17; font: 400 15px/1.5 'JetBrains Mono', monospace; }
  a { color: inherit; }
  [hidden] { display: none !important; }
  .wrap { max-width: 800px; margin: 0 auto; padding: 24px 12px 48px; }
  .brand { display: block; width: fit-content; margin: 0 auto 16px; padding: 8px; color: #9ca3af; font: 700 14px 'Inter', sans-serif; text-decoration: none; }
  .brand:hover { color: #fff; }
  .menu { background: #f6f1e3; padding: 12px; border-radius: 4px; }
  .frame { border: 3px double #1c1a17; padding: 32px 16px; }
  header { text-align: center; }
  h1 { font: 900 44px/1 'Inter', sans-serif; letter-spacing: -0.04em; }
  h1 small { display: block; margin-top: 12px; font: 700 18px/1.3 'Inter', sans-serif; letter-spacing: -0.01em; }
  header p { margin-top: 8px; color: #5c5547; }
  form { display: flex; flex-wrap: wrap; gap: 8px; margin: 24px auto 0; max-width: 560px; }
  input { flex: 1 1 220px; min-width: 0; padding: 12px 14px; border: 2px solid #1c1a17; border-radius: 6px; background: #fffdf6; color: inherit; font: 400 16px 'JetBrains Mono', monospace; }
  input::placeholder { color: #6b6355; }
  button { flex: 1 0 auto; padding: 12px 20px; border: 0; border-radius: 6px; background: #1c1a17; color: #f6f1e3; font: 700 16px 'JetBrains Mono', monospace; cursor: pointer; }
  button:hover { background: #3a362f; }
  :focus-visible { outline: 2px solid #c2410c; outline-offset: 2px; }
  #off-menu { margin-top: 32px; text-align: center; overflow-wrap: anywhere; }
  nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 20px; margin-top: 20px; }
  nav a { padding: 6px 0; text-underline-offset: 4px; }
  nav span { color: #6b6355; }
  section { margin-top: 48px; scroll-margin-top: 16px; }
  h2 { font: 900 28px/1.1 'Inter', sans-serif; letter-spacing: -0.03em; }
  .note { margin: 4px 0 12px; color: #5c5547; }
  ul { list-style: none; }
  li { break-inside: avoid; }
  li a { display: flex; align-items: baseline; gap: 8px; padding: 9px 4px; line-height: 1.4; text-decoration: none; border-radius: 4px; }
  li a:hover { background: #e9e0c8; }
  .dots { flex: 1; min-width: 16px; border-bottom: 2px dotted #a89e88; }
  .small { margin-top: 48px; padding-top: 20px; border-top: 2px dashed #1c1a17; text-align: center; }
  footer { margin-top: 24px; text-align: center; color: #9ca3af; font-size: 13px; }
  footer a:hover { color: #fff; }
  @media (min-width: 680px) {
    .frame { padding: 48px 40px; }
    h1 { font-size: 72px; }
    h1 small { font-size: 22px; }
    ul { columns: 2; column-gap: 40px; }
    li a { padding: 6px 4px; }
  }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
</style>
</head>
<body>
<div class="wrap">
  <a class="brand" href="/">🍳 AM I COOKED?</a>
  <main class="menu"><div class="frame">
    <header>
      <h1>The Menu <small>Will AI replace your job? ${jobs.length} jobs, ranked.</small></h1>
      <p>Prices are AI risk scores out of 100. Lower is better.</p>
    </header>
    <form action="/" method="get" id="order">
      <input type="search" name="job" id="q" placeholder="Find your job..." aria-label="Your job title" maxlength="80" autocomplete="off" required pattern=".*\\S.*">
      <button type="submit">Cook my job</button>
    </form>
    <p id="off-menu" role="status" hidden></p>
    <nav aria-label="Menu sections">
      ${nav}
    </nav>
${sections}
    <p class="small">No substitutions. AI is working on it.</p>
  </div></main>
  <footer><a href="/">Home</a> · <a href="/#leaderboard">Leaderboard</a> · Built by <a href="https://x.com/spencervail" target="_blank" rel="noopener">@spencervail</a></footer>
</div>
<script>
  const track = action => fetch('/api/event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }), keepalive: true,
  }).catch(() => {})
  track('jobs_index_view')

  const q = document.getElementById('q')
  const offMenu = document.getElementById('off-menu')
  const nav = document.querySelector('nav')
  const items = [...document.querySelectorAll('li')].map(li => ({ li, name: li.querySelector('.name').textContent.toLowerCase() }))

  function filter() {
    const text = q.value.trim().toLowerCase()
    let found = 0
    for (const { li, name } of items) {
      li.hidden = !name.includes(text)
      if (!li.hidden) found++
    }
    for (const s of document.querySelectorAll('section')) s.hidden = !s.querySelector('li:not([hidden])')
    nav.hidden = text !== ''
    offMenu.hidden = found > 0
    offMenu.textContent = found > 0 ? '' : '"' + q.value.trim() + '" isn\\'t on the menu. Hit the button and the kitchen will make it anyway.'
  }
  q.addEventListener('input', filter)
  filter() // the browser may restore typed text on Back

  document.getElementById('order').addEventListener('submit', () => track('jobs_index_submit'))
  document.querySelector('main').addEventListener('click', e => { if (e.target.closest('li a')) track('jobs_index_job_click') })
</script>
</body>
</html>`
}

const CACHE_TTL = 60 * 60 * 1000 // 1 hour, same as the sitemap

export function createJobsIndexHandler(pool) {
  let cache = { html: null, at: 0 }
  return async (_req, res) => {
    if (!cache.html || Date.now() - cache.at > CACHE_TTL) {
      try {
        const { rows } = await pool.query(`SELECT slug, analysis_json::jsonb->'dimensions' AS dimensions FROM seo_pages`)
        const menu = buildMenu(rows)
        if (menu.length === 0) throw new Error('no job pages to list')
        cache = { html: renderJobsIndex(menu), at: Date.now() }
      } catch (err) {
        console.error('[seo] Jobs index failed:', err.message)
        // An old menu beats an error page
        if (!cache.html) return res.status(503).set('Retry-After', '60').send('The kitchen is backed up. Please try again in a minute.')
      }
    }
    res.set('Cache-Control', 'public, max-age=3600')
    res.type('html').send(cache.html)
  }
}
