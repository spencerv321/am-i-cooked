export function trackEvent(action) {
  fetch('/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
    keepalive: true, // survive clicks that navigate away
  }).catch(() => {})
}

export async function fetchLeaderboard() {
  const res = await fetch('/api/leaderboard')
  if (!res.ok) throw new Error('Failed to load leaderboard')
  return res.json()
}

export async function fetchTrending() {
  const res = await fetch('/api/trending')
  if (!res.ok) throw new Error('Failed to load trending')
  return res.json()
}

export async function fetchCompanyLeaderboard() {
  const res = await fetch('/api/company-leaderboard')
  if (!res.ok) throw new Error('Failed to load company leaderboard')
  return res.json()
}

// Cached titles come back from the server in ~200ms. Hold the loading state
// briefly so the result doesn't flash in before the quip is readable — an
// instant answer reads as canned, a short "cook" reads as computed.
const MIN_CACHED_LOADING_MS = 1400

export async function analyzeJob(jobTitle, description = '') {
  const body = { jobTitle }
  if (description) body.description = description

  const started = Date.now()
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || 'Something went wrong. Please try again.')
  }

  const data = await res.json()
  if (data.cached) {
    const remaining = MIN_CACHED_LOADING_MS - (Date.now() - started)
    if (remaining > 0) await new Promise(r => setTimeout(r, remaining))
  }
  return data
}

export async function subscribeEmail(email, jobTitle, score, type = 'job', source = 'score_result') {
  const res = await fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, jobTitle, score, type, source }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Something went wrong. Try again?')
  }
  return res.json()
}

export async function analyzeCompany(companyName) {
  const res = await fetch('/api/analyze-company', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyName }),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || 'Something went wrong. Please try again.')
  }

  return res.json()
}
