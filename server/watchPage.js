// Link previews for /watch and /watch/:job. Serves the normal app page with its title,
// description and preview image swapped, so people and preview bots get the same HTML.
import { getWatchJob } from './watchJobs.js'

const SITE_URL = 'https://amicooked.io'
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export const watchHeadline = job => `Watch AI ${job ? job.shareNoun : 'do your job'}`

export function renderWatchHtml(indexHtml, job) {
  const title = esc(watchHeadline(job))
  const description = esc(job
    ? `Claude does one real ${job.title.toLowerCase()} task, live, in seconds. Cooked, or not even close? You be the judge.`
    : 'Pick your job and watch Claude do one real task from it, live. Cooked, or not even close? You be the judge.')
  const url = `${SITE_URL}/watch${job ? `/${job.id}` : ''}`
  // Bump v when the card design changes: platforms cache by URL
  const image = `${SITE_URL}/api/og/watch?${job ? `job=${job.id}&amp;` : ''}v=1`

  const meta = {
    'name="description"': description,
    'property="og:title"': title,
    'property="og:description"': description,
    'property="og:image"': image,
    'property="og:url"': url,
    'name="twitter:title"': title,
    'name="twitter:description"': description,
    'name="twitter:image"': image,
  }
  let html = indexHtml
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title} | Am I Cooked?</title>`)
    .replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${url}" />`)
  for (const [attr, content] of Object.entries(meta)) {
    html = html.replace(new RegExp(`<meta ${attr}[^>]*>`), () => `<meta ${attr} content="${content}" />`)
  }
  return html
}

export function createWatchPageHandler(indexHtml) {
  return (req, res) => {
    const job = req.params.job ? getWatchJob(req.params.job) : null
    if (req.params.job && !job) return res.redirect(302, '/watch')
    res.set('Cache-Control', 'no-cache')
    res.type('html').send(renderWatchHtml(indexHtml, job))
  }
}
