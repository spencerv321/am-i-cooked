/**
 * SEO Job Pages — server-rendered pages at /jobs/:slug for organic search traffic.
 *
 * Flow:
 * 1. Human/bot visits /jobs/accountant
 * 2. Server checks seo_pages DB table for cached page
 * 3. Cached + has dimensions → recompute score from current scoring.js, serve fresh HTML
 * 4. Cached + no dimensions (old v1 page) → treat as stale, regenerate
 * 5. Not cached (human) → show loading page with auto-refresh, kick off generation
 * 6. Not cached (bot) → return 503 + Retry-After: 60 (tells Google to come back)
 * 7. Once generated, dimensions + content are stored; score is always recomputed live
 */

import Anthropic from '@anthropic-ai/sdk'
import { SYSTEM_PROMPT } from './prompt.js'
import { computeScore, scoreToStatus, scoreToEmoji, validateDimensions } from './scoring.js'
import { isBot } from './bot-detection.js'
import { CURATED_SLUGS, CURATED_TITLE_BY_SLUG } from './curatedJobs.js'

export const SITE_URL = 'https://amicooked.io'

// ── Slug helpers ──

export function slugify(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
}

// Curated jobs use the title as written in curatedJobs.js, so HVAC doesn't become "Hvac"
export function slugToTitle(slug) {
  return CURATED_TITLE_BY_SLUG.get(slug) ?? slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
}

// Lowercase for mid-sentence use, leaving acronyms alone: "HVAC technician"
export function lowerTitle(title) {
  return title.replace(/\S+/g, word => /[A-Z].*[A-Z]/.test(word) ? word : word.toLowerCase())
}

// ── HTML escaping ──

export function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

// ── Score helpers (same as share.js / tracker.js) ──

function scoreColor(score) {
  if (score <= 20) return '#22c55e'
  if (score <= 40) return '#86efac'
  if (score <= 60) return '#f59e0b'
  if (score <= 80) return '#f97316'
  return '#ef4444'
}

function scoreEmoji(score) {
  if (score <= 20) return '🧊'
  if (score <= 40) return '🥩'
  if (score <= 60) return '🍳'
  if (score <= 80) return '🔥'
  return '💀'
}

function scoreStatus(score) {
  if (score <= 20) return 'Raw'
  if (score <= 40) return 'Medium Rare'
  if (score <= 60) return 'Medium'
  if (score <= 80) return 'Well Done'
  return 'Fully Cooked'
}

// ── Category classifier ──
// Maps a job title to a broad industry category for related-jobs grouping.

export function getCategoryForJob(title) {
  const t = title.toLowerCase()
  // Healthcare — check before Tech to avoid "medical coder" → Tech, etc.
  if (/nurse|doctor|surgeon|dentist|pharmacist|therapist|psychologist|radiolog|physician|hygienist|paramedic|veterinarian|anesthesiologist|optometrist|medical |oncologist|dermatologist|cardiologist|phlebotomist|nutritionist|pathologist|home health|audiologist/.test(t)) return 'Healthcare'
  // Tech — broad: any developer/engineer not caught by Trades, plus common tech roles
  if (/software|web developer|frontend|backend|mobile app|devops|data scientist|ux designer|ux writer|qa tester|product manager|cybersecurity|information security|machine learning|cloud architect|solutions architect|technical writer|it support|data analyst|data engineer|business intelligence|network engineer|database administrator|systems administrator|systems analyst|site reliability|scrum master|game developer|salesforce|business analyst|ai researcher|prompt engineer|blockchain|embedded systems|computer vision|nlp engineer|platform engineer|software architect|security engineer|developer|programmer/.test(t)) return 'Tech'
  // Finance — check before Legal (compliance officer goes here)
  if (/accountant|financial analyst|investment banker|tax preparer|bookkeeper|auditor|insurance underwriter|insurance agent|loan officer|financial advisor|actuary|real estate|stockbroker|risk manager|credit analyst|mortgage broker|bank teller|payroll|budget analyst|portfolio manager|procurement|compliance officer|claims adjuster|underwriter|wealth manager/.test(t)) return 'Finance'
  // Legal
  if (/lawyer|paralegal|legal secretary|legal analyst|judge|court reporter|attorney|patent/.test(t)) return 'Legal'
  // Education
  if (/teacher|professor|tutor|school counselor|librarian|curriculum developer|special education|instructional designer|academic advisor|principal|corporate trainer|esl|online course/.test(t)) return 'Education'
  // Creative — check architect here only if not caught by Tech above
  if (/graphic designer|photographer|videographer|animator|copywriter|content writer|journalist|editor|music producer|actor|interior designer|fashion designer|art director|translator|architect|marketing manager|public relations|social media manager|video editor|brand strategist|podcast producer|game designer|seo specialist|email marketer|voice actor|creative director|illustrator/.test(t)) return 'Creative'
  // Trades
  if (/electrician|plumber|carpenter|welder|hvac|mechanic|construction worker|landscaper|painter|roofer|mason|pipefitter|sheet metal|solar panel|elevator technician|industrial maintenance/.test(t)) return 'Trades'
  // Service
  if (/chef|bartender|waiter|barista|hotel manager|flight attendant|travel agent|hair stylist|personal trainer|event planner|concierge|dog trainer|fitness coach|esthetician|massage therapist/.test(t)) return 'Service'
  // Transportation
  if (/truck driver|pilot|bus driver|uber driver|delivery driver|air traffic|logistics coordinator|freight broker|ship captain|railroad engineer/.test(t)) return 'Transportation'
  // Admin
  if (/executive assistant|receptionist|data entry|customer service|call center|human resources|recruiter|office manager|administrative assistant|operations manager|project coordinator|hr specialist|benefits administrator|quality assurance manager|compliance manager/.test(t)) return 'Admin'
  // Public Safety
  if (/firefighter|police officer|social worker|emergency management/.test(t)) return 'Public Safety'
  return 'Other'
}

// ── Claude API for generation ──

let apiClient = null
function getClient() {
  if (!apiClient) {
    apiClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  }
  return apiClient
}

const MODEL = 'claude-sonnet-4-6'

// In-memory dedup — prevents duplicate concurrent Claude calls for the same slug
const pendingGenerations = new Map()

async function generateSeoPage(pool, slug, title) {
  // Dedup check — if already generating this slug, wait for the existing promise
  if (pendingGenerations.has(slug)) {
    return pendingGenerations.get(slug)
  }

  const promise = (async () => {
    try {
      const message = await getClient().messages.create({
        model: MODEL,
        max_tokens: 1024,
        thinking: { type: 'disabled' },
        output_config: { effort: 'low' },
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [{ role: 'user', content: `Job title: ${title}` }],
      })

      let text = message.content[0].text
      text = text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim()
      const data = JSON.parse(text)

      // Validate dimensions and compute score server-side
      const dimCheck = validateDimensions(data.dimensions)
      if (!dimCheck.valid) {
        throw new Error(`Invalid dimensions from Claude: ${dimCheck.error}`)
      }
      data.score = computeScore(data.dimensions)
      data.status = scoreToStatus(data.score)
      data.status_emoji = scoreToEmoji(data.score)

      const category = getCategoryForJob(title)

      // Store in DB (including category)
      await pool.query(`
        INSERT INTO seo_pages (slug, title, analysis_json, score, status, category)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (slug) DO UPDATE SET
          title = $2, analysis_json = $3, score = $4, status = $5, category = $6,
          generated_at = NOW()
      `, [slug, title, JSON.stringify(data), data.score, data.status, category])

      return data
    } finally {
      pendingGenerations.delete(slug)
    }
  })()

  pendingGenerations.set(slug, promise)
  return promise
}

// ── Dimension breakdown renderer ──

function renderDimensionBreakdown(dimensions) {
  if (!dimensions) return ''

  const dims = [
    { key: 'routine_data_text',          label: 'Routine Data & Text',      type: 'vuln' },
    { key: 'structured_rule_analysis',   label: 'Rule-Based Analysis',       type: 'vuln' },
    { key: 'content_creation',           label: 'Content Creation',          type: 'vuln' },
    { key: 'novel_problem_solving',      label: 'Complex Problem Solving',   type: 'vuln' },
    { key: 'physical_and_environmental', label: 'Physical & Environmental',  type: 'protect' },
    { key: 'interpersonal_emotional',    label: 'Interpersonal & Emotional', type: 'protect' },
  ]

  const bars = dims.map(d => {
    const val = dimensions[d.key] ?? 0
    const color = d.type === 'vuln' ? '#f97316' : '#22c55e'
    return `
    <div style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;margin-bottom:3px">
        <span style="font-size:13px;color:#9ca3af">${d.label}</span>
        <span style="font-size:13px;color:${color};font-family:'JetBrains Mono',monospace;font-weight:600">${val}%</span>
      </div>
      <div style="height:5px;background:#1e1e1e;border-radius:999px;overflow:hidden">
        <div style="height:100%;width:${val}%;background:${color};border-radius:999px"></div>
      </div>
    </div>`
  }).join('')

  return `
  <div class="section">
    <h2>⚙️ Why This Score</h2>
    <p style="color:#6b7280;font-size:13px;margin-bottom:16px">How tasks in this role break down by AI vulnerability</p>
    ${bars}
    <div style="display:flex;gap:16px;margin-top:4px;font-size:12px;color:#4b5563;font-family:'JetBrains Mono',monospace">
      <span>🟠 AI-vulnerable</span>
      <span>🟢 AI-resistant</span>
    </div>
  </div>`
}

// ── Meta description builder ──
// Returns a score-tailored description under 160 chars optimised for Google CTR.
// Avoids using the raw tldr (a full Claude paragraph) which truncates poorly.

function buildMetaDescription(title, score) {
  if (score <= 20) {
    return `${title} scores ${score}/100 for AI disruption — one of the safest careers. See why physical presence and human judgment protect this role.`
  }
  if (score <= 40) {
    return `${title} scores ${score}/100 — mostly AI-resistant. Discover which tasks face automation risk and what keeps this career secure.`
  }
  if (score <= 60) {
    return `${title} scores ${score}/100 for AI disruption — a mixed picture. See which tasks AI will replace and what remains human.`
  }
  if (score <= 80) {
    return `${title} scores ${score}/100 — heavily exposed to AI automation. See which tasks are at risk and what the next 5 years look like.`
  }
  return `${title} scores ${score}/100 — AI is already doing large parts of this job. Full breakdown of what's at risk and when it happens.`
}

// ── HTML Rendering ──

function tldrSupplement(title, score) {
  if (score <= 20) return `${title} roles remain highly resistant to AI automation thanks to strong physical, emotional, or contextual demands that current AI cannot replicate.`
  if (score <= 40) return `While AI tools can assist with certain parts of the role, the core of ${title} work stays firmly human for the foreseeable future.`
  if (score <= 60) return `${title} roles face moderate disruption — AI will increasingly handle routine tasks while complex judgment calls remain human.`
  if (score <= 80) return `AI tools are already entering ${title} workflows, and the automation trend is expected to accelerate significantly within the next 5 years.`
  return `The skills that define ${title} work today are highly replicable by current AI systems, making significant displacement within the next 2–3 years very likely.`
}

function renderSeoHtml(slug, title, analysis, relatedJobs = [], category = null) {
  const score = analysis.score
  const status = analysis.status
  const emoji = scoreEmoji(score)
  const color = scoreColor(score)
  const escapedTitle = escHtml(title)
  const escapedTldr = escHtml(analysis.tldr || '')
  const metaDescription = escHtml(buildMetaDescription(title, score))
  const ogImageUrl = `${SITE_URL}/api/og?title=${encodeURIComponent(title)}&score=${score}&status=${encodeURIComponent(status)}&v=3`
  const canonicalUrl = `${SITE_URL}/jobs/${slug}`

  // Build vulnerable tasks HTML
  const vulnerableTasks = (analysis.vulnerable_tasks || []).map(t => {
    const riskColor = t.risk === 'high' ? '#ef4444' : t.risk === 'medium' ? '#f59e0b' : '#22c55e'
    return `<li style="padding:8px 0;border-bottom:1px solid #1e1e1e;display:flex;justify-content:space-between;align-items:center">
      <span>${escHtml(t.task)}</span>
      <span style="color:${riskColor};font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;padding:2px 8px;border:1px solid ${riskColor};border-radius:999px;white-space:nowrap;margin-left:12px">${escHtml(t.risk)}</span>
    </li>`
  }).join('')

  // Build safe tasks HTML
  const safeTasks = (analysis.safe_tasks || []).map(t => {
    return `<li style="padding:8px 0;border-bottom:1px solid #1e1e1e">
      <div>${escHtml(t.task)}</div>
      <div style="color:#6b7280;font-size:13px;margin-top:2px">${escHtml(t.reason)}</div>
    </li>`
  }).join('')

  // Build related jobs links (category-grouped + score-proximity)
  const relatedHtml = relatedJobs.length > 0 ? `
    <div style="margin-top:32px;padding:20px;background:#141414;border:1px solid #1e1e1e;border-radius:12px">
      <h2 style="color:#9ca3af;font-size:14px;text-transform:uppercase;letter-spacing:2px;margin:0 0 12px 0;font-family:'JetBrains Mono',monospace">Related Jobs</h2>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        ${relatedJobs.map(j => `<a href="/jobs/${escHtml(j.slug)}" onclick="fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'seo_page_related_click'})})" style="color:${scoreColor(j.score)};background:#0a0a0a;border:1px solid #1e1e1e;padding:6px 14px;border-radius:8px;text-decoration:none;font-size:14px;display:inline-flex;flex-direction:column;gap:1px;transition:border-color 0.2s" onmouseover="this.style.borderColor='#333'" onmouseout="this.style.borderColor='#1e1e1e'"><span>${escHtml(slugToTitle(j.slug))} <span style="opacity:0.6">${j.score}/100</span></span>${j.category && j.category !== 'Other' ? `<span style="font-size:11px;color:#4b5563;font-family:'JetBrains Mono',monospace">${escHtml(j.category)}</span>` : ''}</a>`).join('')}
      </div>
      <p style="margin-top:14px;font-size:14px"><a href="/jobs" style="color:#f59e0b">See every job on the menu</a></p>
    </div>` : ''

  // Dimension breakdown section (only for pages with decomposition data)
  const dimensionBreakdownHtml = renderDimensionBreakdown(analysis.dimensions)

  // Schema.org FAQPage structured data
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `Will AI replace ${title}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${title} has an AI disruption score of ${score}/100 (${status}). ${analysis.tldr || ''}`,
        },
      },
      {
        '@type': 'Question',
        name: `What ${lowerTitle(title)} tasks are at risk from AI?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: (analysis.vulnerable_tasks || []).map(t => `${t.task} (${t.risk} risk)`).join('; ') || 'Analysis pending.',
        },
      },
      {
        '@type': 'Question',
        name: `When will AI replace ${lowerTitle(title)}s?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: analysis.timeline ? `According to our AI analysis, ${analysis.timeline}` : `The timeline for AI disruption of ${title} roles depends on the pace of automation technology development and adoption. Check the full analysis for details.`,
        },
      },
      {
        '@type': 'Question',
        name: `What ${lowerTitle(title)} skills are safe from AI?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: (analysis.safe_tasks || []).map(t => t.task).join('; ') || `Some aspects of ${title} work remain difficult for AI to replicate, including tasks requiring physical presence, nuanced human judgment, and interpersonal skills.`,
        },
      },
    ],
  }

  // Schema.org BreadcrumbList
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Am I Cooked?', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'All Jobs', item: `${SITE_URL}/jobs` },
      { '@type': 'ListItem', position: 3, name: `Will AI Replace ${title}?`, item: canonicalUrl },
    ],
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Will AI Replace ${escapedTitle}? AI Disruption Score: ${score}/100 — Am I Cooked?</title>
<meta name="description" content="${metaDescription}">
<link rel="canonical" href="${canonicalUrl}">

<!-- Open Graph -->
<meta property="og:title" content="Will AI Replace ${escapedTitle}? Score: ${score}/100 ${emoji}">
<meta property="og:description" content="${metaDescription}">
<meta property="og:image" content="${ogImageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${canonicalUrl}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Am I Cooked?">

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Will AI Replace ${escapedTitle}? ${score}/100 ${emoji}">
<meta name="twitter:description" content="${metaDescription}">
<meta name="twitter:image" content="${ogImageUrl}">

<!-- Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">

<!-- Schema.org -->
<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>

<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: #0a0a0a;
    color: #e5e5e5;
    font-family: 'Inter', system-ui, -apple-system, sans-serif;
    line-height: 1.6;
    min-height: 100vh;
  }
  a { color: inherit; }
  .container {
    max-width: 640px;
    margin: 0 auto;
    padding: 48px 20px;
  }
  .brand {
    text-align: center;
    margin-bottom: 8px;
  }
  .brand a {
    color: #6b7280;
    text-decoration: none;
    font-size: 14px;
    letter-spacing: 2px;
    text-transform: uppercase;
    font-weight: 600;
  }
  .brand a:hover { color: #9ca3af; }
  .job-title-heading {
    text-align: center;
    margin-bottom: 24px;
  }
  .question {
    display: block;
    font-size: 14px;
    color: #6b7280;
    font-family: 'JetBrains Mono', monospace;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 4px;
    font-weight: 400;
  }
  .job-title {
    display: block;
    font-size: 28px;
    font-weight: 700;
    color: #f5f5f5;
  }
  .score-section {
    text-align: center;
    margin-bottom: 24px;
  }
  .score-number {
    font-size: 96px;
    font-weight: 900;
    font-family: 'JetBrains Mono', monospace;
    line-height: 1;
    color: ${color};
  }
  .score-label {
    font-size: 14px;
    color: #6b7280;
    font-family: 'JetBrains Mono', monospace;
  }
  .progress-bar {
    width: 100%;
    max-width: 320px;
    height: 8px;
    background: #141414;
    border-radius: 999px;
    margin: 12px auto 0;
    border: 1px solid #1e1e1e;
    overflow: hidden;
  }
  .progress-fill {
    height: 100%;
    border-radius: 999px;
    background: ${color};
    width: ${score}%;
  }
  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 20px;
    border: 2px solid ${color};
    border-radius: 999px;
    background: #141414;
    font-weight: 700;
    color: ${color};
    text-transform: uppercase;
    letter-spacing: 2px;
    font-size: 16px;
    margin-bottom: 24px;
  }
  .hot-take {
    background: #141414;
    border: 1px solid #1e1e1e;
    border-left: 3px solid ${color};
    padding: 16px 20px;
    border-radius: 0 12px 12px 0;
    font-style: italic;
    color: #d4d4d4;
    margin-bottom: 16px;
    font-size: 15px;
  }
  .timeline {
    text-align: center;
    color: #9ca3af;
    font-family: 'JetBrains Mono', monospace;
    font-size: 14px;
    margin-bottom: 24px;
  }
  .section {
    background: #141414;
    border: 1px solid #1e1e1e;
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 16px;
  }
  .section h2 {
    color: #9ca3af;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 12px;
    font-family: 'JetBrains Mono', monospace;
  }
  .section ul { list-style: none; }
  .section ul li:last-child { border-bottom: none !important; }
  .tldr {
    background: #141414;
    border: 1px solid #1e1e1e;
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 24px;
  }
  .tldr h2 {
    color: #9ca3af;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 8px;
    font-family: 'JetBrains Mono', monospace;
  }
  .tldr p { color: #d4d4d4; font-size: 15px; }
  .cta {
    text-align: center;
    margin: 32px 0;
  }
  .cta h2 {
    color: #f5f5f5;
    font-size: 22px;
    line-height: 1.25;
    margin-bottom: 14px;
  }
  .cta form {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .cta input {
    flex: 1 1 240px;
    min-width: 0;
    background: #141414;
    border: 1px solid #333;
    border-radius: 12px;
    color: #f5f5f5;
    font-family: 'JetBrains Mono', monospace;
    font-size: 16px;
    padding: 14px 16px;
  }
  .cta input:focus { outline: 2px solid #f59e0b; outline-offset: 1px; }
  .cta button {
    flex: 1 0 auto;
    border: 0;
    cursor: pointer;
    font-family: inherit;
    background: #f59e0b;
    color: #0a0a0a;
    font-weight: 700;
    font-size: 16px;
    padding: 14px 32px;
    border-radius: 12px;
    transition: background 0.2s;
  }
  .cta button:hover { background: #d97706; }
  .cta p {
    color: #6b7280;
    font-size: 13px;
    margin-top: 8px;
  }
  .footer {
    text-align: center;
    color: #4b5563;
    font-size: 13px;
    margin-top: 48px;
    padding-top: 24px;
    border-top: 1px solid #1e1e1e;
  }
  .footer a { color: #6b7280; text-decoration: none; }
  .footer a:hover { color: #9ca3af; }
</style>
</head>
<body>
<div class="container">
  <div class="brand"><a href="/">🍳 AM I COOKED?</a></div>
  <h1 class="job-title-heading">
    <span class="question">Will AI Replace...</span>
    <span class="job-title">${escapedTitle}?</span>
  </h1>

  <div class="score-section">
    <p class="score-label">AI Disruption Score</p>
    <div class="score-number">${score}</div>
    <div class="progress-bar"><div class="progress-fill"></div></div>
  </div>

  <div style="text-align:center;margin-bottom:24px">
    <span class="status-pill">${emoji} ${escHtml(status)}</span>
  </div>

  <div class="hot-take">"${escHtml(analysis.hot_take || '')}"</div>

  <p class="timeline">⏱ Timeline: ${escHtml(analysis.timeline || 'N/A')}</p>

  <div class="section">
    <h2>🚨 What's at Risk</h2>
    <ul>${vulnerableTasks}</ul>
  </div>

  <div class="section">
    <h2>🛡️ What's Safe (For Now)</h2>
    <ul>${safeTasks}</ul>
  </div>

  <div class="tldr">
    <h2>TL;DR</h2>
    <p>${escapedTldr} ${escHtml(tldrSupplement(title, score))}</p>
  </div>

  ${dimensionBreakdownHtml}

  <div class="cta">
    <h2>Enough about them. How cooked are you?</h2>
    <form action="/" method="get" onsubmit="fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'seo_page_cta_click'}),keepalive:true})">
      <input type="text" name="job" placeholder="Enter your job title..." aria-label="Your job title" maxlength="80" required pattern=".*\\S.*">
      <button type="submit">Find Out →</button>
    </form>
    <p>Free, instant AI disruption analysis</p>
  </div>

  ${relatedHtml}

  <div class="footer">
    <p>Powered by Claude · Built by <a href="https://x.com/spencervail" target="_blank" rel="noopener">@spencervail</a></p>
    <p style="margin-top:4px"><a href="/">Home</a> · <a href="/jobs">All jobs</a> · <a href="/#leaderboard">Leaderboard</a> · <a href="/?compare=${encodeURIComponent(title)}">Compare jobs</a></p>
  </div>
</div>

<script>
  // Track SEO page view
  fetch('/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'seo_page_view' })
  }).catch(() => {})
</script>
</body>
</html>`
}

function renderLoadingHtml(slug, title) {
  const escapedTitle = escHtml(title)

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Analyzing ${escapedTitle}... — Am I Cooked?</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="6">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: #0a0a0a;
    color: #e5e5e5;
    font-family: 'Inter', system-ui, sans-serif;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .container {
    text-align: center;
    padding: 20px;
  }
  .emoji { font-size: 48px; margin-bottom: 16px; }
  h1 {
    font-size: 24px;
    font-weight: 700;
    margin-bottom: 8px;
  }
  p {
    color: #6b7280;
    font-size: 15px;
    margin-bottom: 24px;
  }
  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid #1e1e1e;
    border-top-color: #f59e0b;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    margin: 0 auto;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
</head>
<body>
<div class="container">
  <div class="emoji">🍳</div>
  <h1>Analyzing ${escapedTitle}...</h1>
  <p>Our AI is cooking up the results. This page will refresh automatically.</p>
  <div class="spinner"></div>
</div>
<script>
  // Poll for completion every 2 seconds
  const slug = ${JSON.stringify(slug)};
  const poll = setInterval(async () => {
    try {
      const res = await fetch('/api/seo-status/' + slug);
      const data = await res.json();
      if (data.ready) {
        clearInterval(poll);
        window.location.reload();
      }
    } catch {}
  }, 2000);
</script>
</body>
</html>`
}

// ── Route handlers ──

export function createSeoPageHandler(pool) {
  return async (req, res) => {
    const slug = req.params.slug?.toLowerCase().trim()
    if (!slug || slug.length > 80 || !/^[a-z0-9-]+$/.test(slug)) {
      return res.status(404).send('Not found')
    }

    const title = slugToTitle(slug)
    const ua = req.get('user-agent') || ''

    // Only curated jobs get a page. Anything else used to trigger an uncapped Claude
    // call and a permanent, indexed page. People go to the app instead, where rate
    // limits apply; crawlers get a 404 so junk pages drop out of search.
    if (!CURATED_SLUGS.has(slug)) {
      if (isBot(ua)) return res.status(404).send('Not found')
      return res.redirect(302, `/?job=${encodeURIComponent(title)}`)
    }

    try {
      // Check DB for cached page (include category column)
      const result = await pool.query(
        'SELECT analysis_json, score, category FROM seo_pages WHERE slug = $1',
        [slug]
      )

      if (result.rows.length > 0) {
        const analysis = JSON.parse(result.rows[0].analysis_json)

        // Dynamic scoring: recompute from stored dimensions using current scoring.js.
        // This means tuning scoring.js is instantly reflected without DB changes.
        if (analysis.dimensions && validateDimensions(analysis.dimensions).valid) {
          analysis.score = computeScore(analysis.dimensions)
          analysis.status = scoreToStatus(analysis.score)
          analysis.status_emoji = scoreToEmoji(analysis.score)
        } else {
          // Old v1 page — no dimensions stored. Treat as stale and regenerate.
          if (!isBot(ua) && pool && process.env.ANTHROPIC_API_KEY) {
            generateSeoPage(pool, slug, title).catch(err => {
              console.error(`[seo] Regeneration failed for ${slug}:`, err.message)
            })
          }
          res.set('Cache-Control', 'no-store')
          return res.type('html').send(renderLoadingHtml(slug, title))
        }

        // Determine category (stored or computed on-the-fly for older pages)
        const category = result.rows[0].category || getCategoryForJob(title)

        // Related jobs: same category first (score-proximity), then fill with cross-category
        const relatedResult = await pool.query(`
          (
            SELECT slug, title, score, category FROM seo_pages
            WHERE slug != $1 AND category = $2 AND category IS NOT NULL AND slug = ANY($4)
            ORDER BY ABS(score - $3)
            LIMIT 4
          )
          UNION ALL
          (
            SELECT slug, title, score, category FROM seo_pages
            WHERE slug != $1 AND (category != $2 OR category IS NULL) AND slug = ANY($4)
            ORDER BY ABS(score - $3)
            LIMIT 3
          )
          LIMIT 6
        `, [slug, category, analysis.score, [...CURATED_SLUGS]])

        const html = renderSeoHtml(slug, title, analysis, relatedResult.rows, category)
        res.set('Cache-Control', 'public, max-age=86400') // 1 day
        return res.type('html').send(html)
      }

      // Not cached — different behavior for bots vs humans
      if (isBot(ua)) {
        // Tell search engines to come back later
        res.set('Retry-After', '60')
        return res.status(503).send('Page is being generated. Please retry later.')
      }

      // Human — show loading page and kick off generation in background
      if (pool && process.env.ANTHROPIC_API_KEY) {
        generateSeoPage(pool, slug, title).catch(err => {
          console.error(`[seo] Generation failed for ${slug}:`, err.message)
        })
      }

      res.set('Cache-Control', 'no-store')
      return res.type('html').send(renderLoadingHtml(slug, title))
    } catch (err) {
      console.error(`[seo] Error serving ${slug}:`, err.message)
      return res.status(500).send('Something went wrong. Please try again.')
    }
  }
}

export function createSeoStatusHandler(pool) {
  return async (req, res) => {
    const slug = req.params.slug?.toLowerCase().trim()
    if (!slug) return res.json({ ready: false })

    try {
      const result = await pool.query(
        'SELECT 1 FROM seo_pages WHERE slug = $1',
        [slug]
      )
      return res.json({ ready: result.rows.length > 0 })
    } catch {
      return res.json({ ready: false })
    }
  }
}

// ── Dynamic Sitemap ──

let sitemapCache = { html: null, generatedAt: 0 }
const SITEMAP_CACHE_TTL = 60 * 60 * 1000 // 1 hour

export function createSitemapHandler(pool) {
  return async (_req, res) => {
    const now = Date.now()

    // Return cached sitemap if fresh
    if (sitemapCache.html && (now - sitemapCache.generatedAt) < SITEMAP_CACHE_TTL) {
      res.set('Content-Type', 'application/xml')
      res.set('Cache-Control', 'public, max-age=3600')
      return res.send(sitemapCache.html)
    }

    try {
      const result = await pool.query(
        'SELECT slug, generated_at FROM seo_pages ORDER BY generated_at DESC'
      )

      const jobUrls = result.rows.filter(row => CURATED_SLUGS.has(row.slug)).map(row => {
        const lastmod = row.generated_at instanceof Date
          ? row.generated_at.toISOString().slice(0, 10)
          : new Date(row.generated_at).toISOString().slice(0, 10)
        return `  <url>
    <loc>${SITE_URL}/jobs/${escHtml(row.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
      }).join('\n')

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/jobs</loc>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
${jobUrls}
</urlset>`

      sitemapCache = { html: xml, generatedAt: now }

      res.set('Content-Type', 'application/xml')
      res.set('Cache-Control', 'public, max-age=3600')
      return res.send(xml)
    } catch (err) {
      console.error('[seo] Sitemap generation failed:', err.message)

      // Fallback — homepage only
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`

      res.set('Content-Type', 'application/xml')
      return res.send(xml)
    }
  }
}
