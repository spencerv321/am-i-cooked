import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { isBot } from './bot-detection.js'
import { getWatchJob } from './watchJobs.js'
import { watchHeadline } from './watchPage.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SITE_URL = 'https://amicooked.io'

// og:image URLs end in &v=N (here and in seo.js). Bump N when the card design changes:
// the images are cached for 7 days and social platforms key on the URL.

// Load fonts once at startup
const interBold = readFileSync(resolve(__dirname, 'fonts', 'Inter-Bold.ttf'))
const interBlack = readFileSync(resolve(__dirname, 'fonts', 'Inter-Black.ttf'))

// Inter has no emoji, so satori drew an empty box for each one. Every emoji used in
// the image markup below (including scoreEmoji()) needs an entry here.
export const EMOJI_FILES = {
  '🍳': '1f373', '🧊': '1f9ca', '🥩': '1f969', '🔥': '1f525', '💀': '1f480', '⚔️': '2694', '🏢': '1f3e2',
}
const graphemeImages = Object.fromEntries(Object.entries(EMOJI_FILES).map(([emoji, file]) => [
  emoji,
  `data:image/svg+xml;base64,${readFileSync(resolve(__dirname, 'emoji', `${file}.svg`)).toString('base64')}`,
]))

// Simple LRU cache for generated PNGs
const imageCache = new Map()
const MAX_CACHE = 500

function cacheSet(key, value) {
  if (imageCache.size >= MAX_CACHE) {
    // Delete oldest entry
    const firstKey = imageCache.keys().next().value
    imageCache.delete(firstKey)
  }
  imageCache.set(key, value)
}

// Sanitize inputs (exported for tests)
export function sanitize(title, score, status) {
  const cleanTitle = String(title || '').slice(0, 100).replace(/[<>"'&]/g, '')
  const cleanScore = Math.max(0, Math.min(100, parseInt(score) || 0))
  const cleanStatus = String(status || '').slice(0, 30).replace(/[<>"'&]/g, '')
  return { title: cleanTitle, score: cleanScore, status: cleanStatus }
}

// HTML-escape for OG tags
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

// Score to color (exported for tests)
export function scoreColor(score) {
  if (score <= 20) return '#22c55e'
  if (score <= 40) return '#86efac'
  if (score <= 60) return '#f59e0b'
  if (score <= 80) return '#f97316'
  return '#ef4444'
}

// Score to emoji (exported for tests)
export function scoreEmoji(score) {
  if (score <= 20) return '🧊'
  if (score <= 40) return '🥩'
  if (score <= 60) return '🍳'
  if (score <= 80) return '🔥'
  return '💀'
}

// Status to display name (capitalize + prettify)
function displayStatus(status) {
  return status
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
}

// Generate the OG image as PNG (single job)
async function generateOgImage(title, score, status, percentile = null) {
  const cacheKey = `${title}|${score}|${status}|${percentile}`
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey)

  const color = scoreColor(score)
  const emoji = scoreEmoji(score)
  const displayTitle = title.replace(/\b\w/g, c => c.toUpperCase())
  const displayStat = displayStatus(status)

  // Satori JSX-like markup (uses React-like object format)
  const markup = {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        boxSizing: 'border-box', // satori ≥0.34 adds padding outside the box without this
        background: '#0a0a0a',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter',
        padding: '40px 60px',
      },
      children: [
        // Top branding
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '8px',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: '28px' },
                  children: '🍳',
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '24px',
                    fontWeight: 900,
                    color: '#ffffff',
                    letterSpacing: '3px',
                    textTransform: 'uppercase',
                  },
                  children: 'AM I COOKED?',
                },
              },
            ],
          },
        },
        // Job title
        {
          type: 'div',
          props: {
            style: {
              fontSize: displayTitle.length > 25 ? '32px' : '40px',
              fontWeight: 700,
              color: '#a3a3a3',
              marginTop: '16px',
              textAlign: 'center',
              maxWidth: '900px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
            children: displayTitle,
          },
        },
        // Big score
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'baseline',
              gap: '8px',
              marginTop: '20px',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '140px',
                    fontWeight: 900,
                    color: color,
                    lineHeight: '1',
                  },
                  children: String(score),
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '40px',
                    fontWeight: 700,
                    color: '#555555',
                  },
                  children: '/100',
                },
              },
            ],
          },
        },
        // Status pill
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '16px',
              padding: '10px 28px',
              border: `2px solid ${color}`,
              borderRadius: '999px',
              background: '#141414',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: '24px' },
                  children: emoji,
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '22px',
                    fontWeight: 700,
                    color: color,
                    textTransform: 'uppercase',
                    letterSpacing: '2px',
                  },
                  children: displayStat,
                },
              },
            ],
          },
        },
        // Percentile line (only if available)
        ...(percentile != null ? [{
          type: 'div',
          props: {
            style: {
              fontSize: '16px',
              color: '#777777',
              marginTop: '12px',
            },
            children: score >= 50
              ? `More cooked than ${percentile}% of jobs`
              : `Safer than ${100 - percentile}% of jobs`,
          },
        }] : []),
        // CTA
        {
          type: 'div',
          props: {
            style: {
              fontSize: '18px',
              color: '#555555',
              marginTop: percentile != null ? '16px' : '28px',
            },
            children: 'Check your job at amicooked.io',
          },
        },
      ],
    },
  }

  const svg = await satori(markup, {
    width: 1200,
    height: 630,
    graphemeImages,
    fonts: [
      { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
      { name: 'Inter', data: interBlack, weight: 900, style: 'normal' },
    ],
  })

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  })
  const pngBuffer = resvg.render().asPng()

  cacheSet(cacheKey, pngBuffer)
  return pngBuffer
}

// Generate compare OG image (two jobs side by side)
async function generateCompareOgImage(title1, score1, status1, title2, score2, status2) {
  const cacheKey = `compare|${title1}|${score1}|${title2}|${score2}`
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey)

  const color1 = scoreColor(score1)
  const color2 = scoreColor(score2)
  const emoji1 = scoreEmoji(score1)
  const emoji2 = scoreEmoji(score2)
  const displayTitle1 = title1.replace(/\b\w/g, c => c.toUpperCase())
  const displayTitle2 = title2.replace(/\b\w/g, c => c.toUpperCase())
  const displayStat1 = displayStatus(status1)
  const displayStat2 = displayStatus(status2)

  function jobColumn(title, score, color, emoji, stat) {
    const titleSize = title.length > 18 ? '22px' : '26px'
    return {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          flex: '1',
          padding: '0 20px',
        },
        children: [
          // Job title
          {
            type: 'div',
            props: {
              style: {
                fontSize: titleSize,
                fontWeight: 700,
                color: '#a3a3a3',
                textAlign: 'center',
                maxWidth: '400px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
              children: title,
            },
          },
          // Score
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                alignItems: 'baseline',
                gap: '4px',
                marginTop: '16px',
              },
              children: [
                {
                  type: 'span',
                  props: {
                    style: {
                      fontSize: '100px',
                      fontWeight: 900,
                      color: color,
                      lineHeight: '1',
                    },
                    children: String(score),
                  },
                },
                {
                  type: 'span',
                  props: {
                    style: {
                      fontSize: '28px',
                      fontWeight: 700,
                      color: '#555555',
                    },
                    children: '/100',
                  },
                },
              ],
            },
          },
          // Status pill
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginTop: '12px',
                padding: '6px 18px',
                border: `2px solid ${color}`,
                borderRadius: '999px',
                background: '#141414',
              },
              children: [
                {
                  type: 'span',
                  props: {
                    style: { fontSize: '18px' },
                    children: emoji,
                  },
                },
                {
                  type: 'span',
                  props: {
                    style: {
                      fontSize: '16px',
                      fontWeight: 700,
                      color: color,
                      textTransform: 'uppercase',
                      letterSpacing: '1px',
                    },
                    children: stat,
                  },
                },
              ],
            },
          },
        ],
      },
    }
  }

  const markup = {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        boxSizing: 'border-box', // satori ≥0.34 adds padding outside the box without this
        background: '#0a0a0a',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter',
        padding: '30px 40px',
      },
      children: [
        // Top branding
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '8px',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: '24px' },
                  children: '⚔️',
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '20px',
                    fontWeight: 900,
                    color: '#ffffff',
                    letterSpacing: '3px',
                    textTransform: 'uppercase',
                  },
                  children: 'JOB SHOWDOWN',
                },
              },
            ],
          },
        },
        // Side-by-side columns
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              marginTop: '20px',
            },
            children: [
              jobColumn(displayTitle1, score1, color1, emoji1, displayStat1),
              // VS divider
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0 10px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '2px',
                          height: '80px',
                          background: '#2a2a2a',
                        },
                        children: '',
                      },
                    },
                    {
                      type: 'span',
                      props: {
                        style: {
                          fontSize: '28px',
                          fontWeight: 900,
                          color: '#555555',
                          margin: '12px 0',
                        },
                        children: 'VS',
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '2px',
                          height: '80px',
                          background: '#2a2a2a',
                        },
                        children: '',
                      },
                    },
                  ],
                },
              },
              jobColumn(displayTitle2, score2, color2, emoji2, displayStat2),
            ],
          },
        },
        // CTA
        {
          type: 'div',
          props: {
            style: {
              fontSize: '16px',
              color: '#555555',
              marginTop: '24px',
            },
            children: 'Compare jobs at amicooked.io',
          },
        },
      ],
    },
  }

  const svg = await satori(markup, {
    width: 1200,
    height: 630,
    graphemeImages,
    fonts: [
      { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
      { name: 'Inter', data: interBlack, weight: 900, style: 'normal' },
    ],
  })

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  })
  const pngBuffer = resvg.render().asPng()

  cacheSet(cacheKey, pngBuffer)
  return pngBuffer
}

// --- Route handlers ---

// GET /r/:title/:score/:status — share page
export function sharePageHandler(req, res) {
  const { title, score, status } = sanitize(
    req.params.title,
    req.params.score,
    req.params.status,
  )

  const ua = req.get('user-agent') || ''

  // Human visitors → redirect to SPA with ?job= prefill (preserve ref for attribution)
  if (!isBot(ua)) {
    const jobParam = encodeURIComponent(title)
    const ref = req.query.ref ? `&ref=${encodeURIComponent(req.query.ref)}` : ''
    return res.redirect(302, `${SITE_URL}/?job=${jobParam}${ref}`)
  }

  // Bot/crawler → serve HTML with dynamic OG tags
  // Normalize title: convert slug-format (software-engineer) or lowercase to proper Title Case
  const displayTitle = title.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  const escapedTitle = escHtml(displayTitle)
  const displayStat = escHtml(displayStatus(status))
  const ogImageUrl = `${SITE_URL}/api/og?title=${encodeURIComponent(title)}&score=${score}&status=${encodeURIComponent(status)}&v=2`
  const emoji = scoreEmoji(score)

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapedTitle} scored ${score}/100 ${emoji} — Am I Cooked?</title>
<meta name="description" content="${escapedTitle} has a ${score}/100 AI disruption score — ${displayStat}. Check your own job at amicooked.io">
<meta property="og:title" content="${escapedTitle} scored ${score}/100 ${emoji} — Am I Cooked?">
<meta property="og:description" content="AI disruption score: ${score}/100 — ${displayStat}. Find out if your job is cooked.">
<meta property="og:image" content="${ogImageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${SITE_URL}/r/${encodeURIComponent(title)}/${score}/${encodeURIComponent(status)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Am I Cooked?">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapedTitle} scored ${score}/100 ${emoji}">
<meta name="twitter:description" content="AI disruption score: ${score}/100 — ${displayStat}. Check your own job at amicooked.io">
<meta name="twitter:image" content="${ogImageUrl}">
<link rel="canonical" href="${SITE_URL}/">
</head>
<body>
<p>Redirecting to <a href="${SITE_URL}/?job=${encodeURIComponent(title)}">Am I Cooked?</a></p>
<script>window.location.href="${SITE_URL}/?job=${encodeURIComponent(title)}"</script>
</body>
</html>`

  res.set('Cache-Control', 'public, max-age=86400')
  res.type('html').send(html)
}

// GET /c/:title1/:score1/:status1/vs/:title2/:score2/:status2 — compare share page
export function comparePageHandler(req, res) {
  const j1 = sanitize(req.params.title1, req.params.score1, req.params.status1)
  const j2 = sanitize(req.params.title2, req.params.score2, req.params.status2)

  const ua = req.get('user-agent') || ''

  // Human visitors → redirect to SPA with ?compare= prefill (preserve ref for attribution)
  if (!isBot(ua)) {
    const compareParam = encodeURIComponent(`${j1.title},${j2.title}`)
    const ref = req.query.ref ? `&ref=${encodeURIComponent(req.query.ref)}` : ''
    return res.redirect(302, `${SITE_URL}/?compare=${compareParam}${ref}`)
  }

  // Bot/crawler → serve HTML with dynamic OG tags
  const t1 = escHtml(j1.title)
  const t2 = escHtml(j2.title)
  const ogImageUrl = `${SITE_URL}/api/og/compare?title1=${encodeURIComponent(j1.title)}&score1=${j1.score}&status1=${encodeURIComponent(j1.status)}&title2=${encodeURIComponent(j2.title)}&score2=${j2.score}&status2=${encodeURIComponent(j2.status)}&v=2`
  const moreCooked = j1.score >= j2.score ? t1 : t2

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>⚔️ ${t1} vs ${t2} — Who's More Cooked?</title>
<meta name="description" content="${t1} (${j1.score}/100) vs ${t2} (${j2.score}/100) — ${moreCooked} is more cooked! Compare jobs at amicooked.io">
<meta property="og:title" content="⚔️ ${t1} (${j1.score}) vs ${t2} (${j2.score}) — Job Showdown">
<meta property="og:description" content="${moreCooked} is more cooked! Compare any two jobs at amicooked.io">
<meta property="og:image" content="${ogImageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${SITE_URL}/c/${encodeURIComponent(j1.title)}/${j1.score}/${encodeURIComponent(j1.status)}/vs/${encodeURIComponent(j2.title)}/${j2.score}/${encodeURIComponent(j2.status)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Am I Cooked?">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="⚔️ ${t1} (${j1.score}) vs ${t2} (${j2.score})">
<meta name="twitter:description" content="${moreCooked} is more cooked! Compare any two jobs at amicooked.io">
<meta name="twitter:image" content="${ogImageUrl}">
<link rel="canonical" href="${SITE_URL}/">
</head>
<body>
<p>Redirecting to <a href="${SITE_URL}/?compare=${encodeURIComponent(j1.title + ',' + j2.title)}">Am I Cooked?</a></p>
<script>window.location.href="${SITE_URL}/?compare=${encodeURIComponent(j1.title + ',' + j2.title)}"</script>
</body>
</html>`

  res.set('Cache-Control', 'public, max-age=86400')
  res.type('html').send(html)
}

// GET /api/og — generate OG image (single job)
export async function ogImageHandler(req, res) {
  try {
    const { title, score, status } = sanitize(
      req.query.title,
      req.query.score,
      req.query.status,
    )

    if (!title) {
      return res.redirect(302, `${SITE_URL}/og-image.png`)
    }

    const percentile = req.percentile ?? null
    const png = await generateOgImage(title, score, status, percentile)

    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=604800') // 7 days
    res.send(png)
  } catch (err) {
    console.error('[share] OG image generation failed:', err.message)
    // Fallback to static image
    res.redirect(302, `${SITE_URL}/og-image.png`)
  }
}

// GET /api/og/compare — generate compare OG image
export async function compareOgImageHandler(req, res) {
  try {
    const j1 = sanitize(req.query.title1, req.query.score1, req.query.status1)
    const j2 = sanitize(req.query.title2, req.query.score2, req.query.status2)

    if (!j1.title || !j2.title) {
      return res.redirect(302, `${SITE_URL}/og-image.png`)
    }

    const png = await generateCompareOgImage(j1.title, j1.score, j1.status, j2.title, j2.score, j2.status)

    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=604800') // 7 days
    res.send(png)
  } catch (err) {
    console.error('[share] Compare OG image generation failed:', err.message)
    res.redirect(302, `${SITE_URL}/og-image.png`)
  }
}

// --- Company share routes ---

// Generate OG image for company analysis
async function generateCompanyOgImage(name, score, status, percentile = null) {
  const cacheKey = `company|${name}|${score}|${status}|${percentile}`
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey)

  const color = scoreColor(score)
  const emoji = scoreEmoji(score)
  const displayName = name.replace(/\b\w/g, c => c.toUpperCase())
  const displayStat = displayStatus(status)

  const markup = {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        boxSizing: 'border-box', // satori ≥0.34 adds padding outside the box without this
        background: '#0a0a0a',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter',
        padding: '40px 60px',
      },
      children: [
        // Top branding
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '4px',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: '28px' },
                  children: '🏢',
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '24px',
                    fontWeight: 900,
                    color: '#ffffff',
                    letterSpacing: '3px',
                    textTransform: 'uppercase',
                  },
                  children: 'AM I COOKED?',
                },
              },
            ],
          },
        },
        // Subtitle
        {
          type: 'div',
          props: {
            style: {
              fontSize: '14px',
              color: '#666666',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              marginBottom: '8px',
            },
            children: 'COMPANY ANALYSIS',
          },
        },
        // Company name
        {
          type: 'div',
          props: {
            style: {
              fontSize: displayName.length > 25 ? '32px' : '40px',
              fontWeight: 700,
              color: '#a3a3a3',
              marginTop: '12px',
              textAlign: 'center',
              maxWidth: '900px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
            children: displayName,
          },
        },
        // Big score
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'baseline',
              gap: '8px',
              marginTop: '20px',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '140px',
                    fontWeight: 900,
                    color: color,
                    lineHeight: '1',
                  },
                  children: String(score),
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '40px',
                    fontWeight: 700,
                    color: '#555555',
                  },
                  children: '/100',
                },
              },
            ],
          },
        },
        // Status pill
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '16px',
              padding: '10px 28px',
              border: `2px solid ${color}`,
              borderRadius: '999px',
              background: '#141414',
            },
            children: [
              {
                type: 'span',
                props: {
                  style: { fontSize: '24px' },
                  children: emoji,
                },
              },
              {
                type: 'span',
                props: {
                  style: {
                    fontSize: '22px',
                    fontWeight: 700,
                    color: color,
                    textTransform: 'uppercase',
                    letterSpacing: '2px',
                  },
                  children: displayStat,
                },
              },
            ],
          },
        },
        // Percentile line (only if available)
        ...(percentile != null ? [{
          type: 'div',
          props: {
            style: {
              fontSize: '16px',
              color: '#777777',
              marginTop: '12px',
            },
            children: score >= 50
              ? `More disrupted than ${percentile}% of companies`
              : `More resilient than ${100 - percentile}% of companies`,
          },
        }] : []),
        // CTA
        {
          type: 'div',
          props: {
            style: {
              fontSize: '18px',
              color: '#555555',
              marginTop: percentile != null ? '16px' : '28px',
            },
            children: 'Check any company at amicooked.io',
          },
        },
      ],
    },
  }

  const svg = await satori(markup, {
    width: 1200,
    height: 630,
    graphemeImages,
    fonts: [
      { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
      { name: 'Inter', data: interBlack, weight: 900, style: 'normal' },
    ],
  })

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  })
  const pngBuffer = resvg.render().asPng()

  cacheSet(cacheKey, pngBuffer)
  return pngBuffer
}

// GET /company/:name/:score/:status — company share page
export function companySharePageHandler(req, res) {
  const { title: name, score, status } = sanitize(
    req.params.name,
    req.params.score,
    req.params.status,
  )

  const ua = req.get('user-agent') || ''

  // Human visitors → redirect to SPA with ?company= prefill
  if (!isBot(ua)) {
    const companyParam = encodeURIComponent(name)
    const ref = req.query.ref ? `&ref=${encodeURIComponent(req.query.ref)}` : ''
    return res.redirect(302, `${SITE_URL}/?company=${companyParam}${ref}`)
  }

  // Bot/crawler → serve HTML with dynamic OG tags
  const escapedName = escHtml(name)
  const displayStat = escHtml(displayStatus(status))
  const ogImageUrl = `${SITE_URL}/api/og/company?name=${encodeURIComponent(name)}&score=${score}&status=${encodeURIComponent(status)}&v=2`
  const emoji = scoreEmoji(score)

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapedName} scored ${score}/100 ${emoji} — Am I Cooked? Company Analysis</title>
<meta name="description" content="${escapedName} has a ${score}/100 AI disruption score — ${displayStat}. Check any company at amicooked.io">
<meta property="og:title" content="${escapedName} scored ${score}/100 ${emoji} — Company Analysis">
<meta property="og:description" content="AI disruption score: ${score}/100 — ${displayStat}. Check any company at amicooked.io">
<meta property="og:image" content="${ogImageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${SITE_URL}/company/${encodeURIComponent(name)}/${score}/${encodeURIComponent(status)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Am I Cooked?">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapedName} scored ${score}/100 ${emoji} — Company Analysis">
<meta name="twitter:description" content="AI disruption score: ${score}/100 — ${displayStat}. Check any company at amicooked.io">
<meta name="twitter:image" content="${ogImageUrl}">
<link rel="canonical" href="${SITE_URL}/">
</head>
<body>
<p>Redirecting to <a href="${SITE_URL}/?company=${encodeURIComponent(name)}">Am I Cooked?</a></p>
<script>window.location.href="${SITE_URL}/?company=${encodeURIComponent(name)}"</script>
</body>
</html>`

  res.set('Cache-Control', 'public, max-age=86400')
  res.type('html').send(html)
}

// GET /api/og/company — generate company OG image
export async function companyOgImageHandler(req, res) {
  try {
    const { title: name, score, status } = sanitize(
      req.query.name,
      req.query.score,
      req.query.status,
    )

    if (!name) {
      return res.redirect(302, `${SITE_URL}/og-image.png`)
    }

    const percentile = req.percentile ?? null
    const png = await generateCompanyOgImage(name, score, status, percentile)

    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=604800') // 7 days
    res.send(png)
  } catch (err) {
    console.error('[share] Company OG image generation failed:', err.message)
    res.redirect(302, `${SITE_URL}/og-image.png`)
  }
}

// Preview card for /watch and /watch/:job. Known jobs only, so at most 11 images are ever drawn.
async function generateWatchOgImage(job) {
  const cacheKey = `watch|${job?.id || ''}`
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey)

  const el = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })
  const pill = (emoji, label) => el({
    alignItems: 'center', gap: '16px', padding: '18px 32px', borderRadius: '16px',
    border: '2px solid #4b5563', fontSize: '34px', fontWeight: 700, color: '#ffffff',
  }, [el({}, emoji), el({}, label)])

  const markup = el({
    width: '100%', height: '100%', boxSizing: 'border-box', padding: '64px 72px',
    flexDirection: 'column', justifyContent: 'space-between', background: '#0a0a0a', fontFamily: 'Inter',
  }, [
    el({ fontSize: '30px', fontWeight: 700, color: '#a3a3a3' }, 'Am I Cooked?'),
    el({ fontSize: '100px', fontWeight: 900, color: '#ffffff', lineHeight: 1.05, letterSpacing: '-3px' }, watchHeadline(job)),
    el({ gap: '24px' }, [pill('💀', 'Cooked'), pill('🧊', 'Not even close')]),
  ])

  const svg = await satori(markup, {
    width: 1200,
    height: 630,
    graphemeImages,
    fonts: [
      { name: 'Inter', data: interBold, weight: 700, style: 'normal' },
      { name: 'Inter', data: interBlack, weight: 900, style: 'normal' },
    ],
  })
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng()
  cacheSet(cacheKey, png)
  return png
}

export async function watchOgImageHandler(req, res) {
  try {
    const png = await generateWatchOgImage(getWatchJob(req.query.job))
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' })
    res.send(png)
  } catch (err) {
    console.error('[og] watch image failed:', err.message)
    res.redirect(302, '/og-image.png')
  }
}
