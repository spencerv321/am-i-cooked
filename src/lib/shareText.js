const SITE_URL = 'https://amicooked.io'

// Goes by sound, not spelling: "an HR manager", "a UX designer", "a union rep".
const SOUNDS_LIKE_CONSONANT = /^(uni(?!n|m)|us(e|a)|ut[ie]|uro|ux|ui|uk|uber|eu|ewe|one|once)/i
const SOUNDS_LIKE_VOWEL = /^([aeiou]|hon(est|or|our)|hour|heir|(hr|hvac|mri|mba|mma|nba|nfl|nhl|ngo|seo|sem|sql|sre|sdr|sdet|fbi|rn|lpn|lvn|rv|x-?ray|md|mc|mp|np|sat)\b)/i

export function withArticle(title) {
  const t = title.trim()
  const article = SOUNDS_LIKE_VOWEL.test(t) && !SOUNDS_LIKE_CONSONANT.test(t) ? 'an' : 'a'
  return `${article} ${title}`
}

// Build percentile snippet for share text (returns empty string if no percentile)
function percentileSnippet(score, percentile, type = 'job') {
  if (percentile == null) return ''
  if (type === 'company') {
    return score >= 50
      ? ` — more disrupted than ${percentile}% of companies`
      : ` — more resilient than ${100 - percentile}% of companies`
  }
  return score >= 50
    ? ` — more cooked than ${percentile}% of jobs`
    : ` — safer than ${100 - percentile}% of jobs`
}

// Build a personalized share URL: /r/plumber/8/raw?ref=twitter
function buildSharePath(jobTitle, score, status, ref = null) {
  const slug = encodeURIComponent(jobTitle.toLowerCase().trim())
  const cleanStatus = encodeURIComponent(
    (status || 'unknown').toLowerCase().replace(/\s+/g, '-')
  )
  const base = `${SITE_URL}/r/${slug}/${score}/${cleanStatus}`
  return ref ? `${base}?ref=${ref}` : base
}

// Build a compare share URL: /c/nurse/42/medium/vs/accountant/67/well-done?ref=twitter
function buildComparePath(title1, score1, status1, title2, score2, status2, ref = null) {
  const slug1 = encodeURIComponent(title1.toLowerCase().trim())
  const s1 = encodeURIComponent((status1 || 'unknown').toLowerCase().replace(/\s+/g, '-'))
  const slug2 = encodeURIComponent(title2.toLowerCase().trim())
  const s2 = encodeURIComponent((status2 || 'unknown').toLowerCase().replace(/\s+/g, '-'))
  const base = `${SITE_URL}/c/${slug1}/${score1}/${s1}/vs/${slug2}/${score2}/${s2}`
  return ref ? `${base}?ref=${ref}` : base
}

export function getShareUrl(jobTitle, score, status, percentile) {
  const shareUrl = buildSharePath(jobTitle, score, status, 'twitter')
  const pct = percentileSnippet(score, percentile)
  const text = `Am I Cooked? My job as ${withArticle(jobTitle)} scored ${score}/100${pct} 🔥\n\nFind out if AI is coming for your job:`
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`
}

export function getLinkedInShareUrl(jobTitle, score, status, percentile) {
  const shareUrl = buildSharePath(jobTitle, score, status, 'linkedin')
  const pct = percentileSnippet(score, percentile)
  const text = `According to amicooked.io, my role as ${withArticle(jobTitle)} has a ${score}/100 AI disruption score${pct}. What do you think — is this accurate?\n\nCheck your own score:`
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}&summary=${encodeURIComponent(text)}`
}

export function getCopyText(jobTitle, score, status, percentile) {
  const shareUrl = buildSharePath(jobTitle, score, status, 'copy')
  const pct = percentileSnippet(score, percentile)
  return `Am I Cooked? My job as ${withArticle(jobTitle)} scored ${score}/100${pct} 🔥\n\nFind out if AI is coming for your job: ${shareUrl}`
}

export function canNativeShare() {
  return typeof navigator !== 'undefined' && !!navigator.share
}

export async function nativeShare(jobTitle, score, status, percentile) {
  if (!canNativeShare()) return false
  const shareUrl = buildSharePath(jobTitle, score, status, 'native')
  const pct = percentileSnippet(score, percentile)
  try {
    await navigator.share({
      title: 'Am I Cooked?',
      text: `My job as ${withArticle(jobTitle)} scored ${score}/100${pct} 🔥 Find out if AI is coming for your job:`,
      url: shareUrl,
    })
    return true
  } catch {
    // User cancelled or share failed — that's fine
    return false
  }
}

// --- Compare share helpers ---

export function getCompareShareUrl(title1, score1, status1, title2, score2, status2) {
  const shareUrl = buildComparePath(title1, score1, status1, title2, score2, status2, 'twitter')
  const winner = score1 > score2 ? title1 : title2
  const text = `⚔️ ${title1} (${score1}/100) vs ${title2} (${score2}/100) — ${winner} is more cooked!\n\nCompare your job:`
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`
}

export function getCompareLinkedInUrl(title1, score1, status1, title2, score2, status2) {
  const shareUrl = buildComparePath(title1, score1, status1, title2, score2, status2, 'linkedin')
  const text = `${title1} (${score1}/100) vs ${title2} (${score2}/100) — who's more at risk from AI? Check the matchup at amicooked.io`
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}&summary=${encodeURIComponent(text)}`
}

export function getCompareCopyText(title1, score1, status1, title2, score2, status2) {
  const shareUrl = buildComparePath(title1, score1, status1, title2, score2, status2, 'copy')
  const winner = score1 > score2 ? title1 : title2
  return `⚔️ ${title1} (${score1}/100) vs ${title2} (${score2}/100) — ${winner} is more cooked!\n\nCompare your job: ${shareUrl}`
}

export async function nativeCompareShare(title1, score1, status1, title2, score2, status2) {
  if (!canNativeShare()) return false
  const shareUrl = buildComparePath(title1, score1, status1, title2, score2, status2, 'native')
  const winner = score1 > score2 ? title1 : title2
  try {
    await navigator.share({
      title: 'Am I Cooked? — Job Showdown',
      text: `⚔️ ${title1} (${score1}/100) vs ${title2} (${score2}/100) — ${winner} is more cooked!`,
      url: shareUrl,
    })
    return true
  } catch {
    return false
  }
}

// --- Company share helpers ---

function buildCompanySharePath(companyName, score, status, ref = null) {
  const slug = encodeURIComponent(companyName.toLowerCase().trim())
  const cleanStatus = encodeURIComponent(
    (status || 'unknown').toLowerCase().replace(/\s+/g, '-')
  )
  const base = `${SITE_URL}/company/${slug}/${score}/${cleanStatus}`
  return ref ? `${base}?ref=${ref}` : base
}

export function getCompanyShareUrl(companyName, score, status, percentile) {
  const shareUrl = buildCompanySharePath(companyName, score, status, 'twitter')
  const pct = percentileSnippet(score, percentile, 'company')
  const text = `${companyName} scored ${score}/100 on the AI disruption index${pct} 🔥\n\nCheck any company:`
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`
}

export function getCompanyLinkedInShareUrl(companyName, score, status, percentile) {
  const shareUrl = buildCompanySharePath(companyName, score, status, 'linkedin')
  const pct = percentileSnippet(score, percentile, 'company')
  const text = `I ran ${companyName} through an AI disruption analysis. It scored ${score}/100${pct}. Check any company:`
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}&summary=${encodeURIComponent(text)}`
}

export function getCompanyCopyText(companyName, score, status, percentile) {
  const shareUrl = buildCompanySharePath(companyName, score, status, 'copy')
  const pct = percentileSnippet(score, percentile, 'company')
  return `Is ${companyName} Cooked? AI disruption score: ${score}/100${pct}\n\nCheck any company: ${shareUrl}`
}

export async function companyNativeShare(companyName, score, status, percentile) {
  if (!canNativeShare()) return false
  const shareUrl = buildCompanySharePath(companyName, score, status, 'native')
  const pct = percentileSnippet(score, percentile, 'company')
  try {
    await navigator.share({
      title: 'Am I Cooked? — Company Analysis',
      text: `${companyName} scored ${score}/100 on the AI disruption index${pct}`,
      url: shareUrl,
    })
    return true
  } catch {
    return false
  }
}
