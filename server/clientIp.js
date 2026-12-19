import { isIP } from 'net'

// Railway puts each request through an edge proxy, so X-Forwarded-For arrives as
// "<visitor>, <railway edge>". Express's `trust proxy: 1` takes the LAST entry —
// the edge. From ~June 2026 that made every visitor look like one of ~75 shared
// addresses, which broke unique counts and geo and made strangers share rate limits.
//
// X-Real-IP is the header Railway documents for the visitor's address, and the edge
// overwrites any value the client sends (verified 2026-12-19), so it can't be faked
// to dodge limits. It is only trusted on Railway: anywhere else a client could set it.
const onRailway = () => Boolean(
  process.env.RAILWAY_PROJECT_ID ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.NODE_ENV === 'production'
)

let warned = false
function warnOnce(reason) {
  if (warned) return
  warned = true
  console.warn(`[ip] ${reason} — per-visitor limits and unique counts may be wrong. See server/clientIp.js`)
}

export function getClientIp(req) {
  const fallback = req.ip || req.socket?.remoteAddress || 'unknown'
  if (!onRailway()) return fallback

  const real = (req.headers['x-real-ip'] || '').trim()
  if (!isIP(real)) {
    // Internal healthchecks have neither header; only a proxied request is suspicious
    if (req.headers['x-forwarded-for']) warnOnce('X-Real-IP missing or invalid')
    return fallback
  }

  // Railway regressed this header once (March 2026: it carried the edge address).
  // The two headers disagreeing is the signature of that, so surface it in the logs.
  const first = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  if (first && first !== real) warnOnce('X-Real-IP disagrees with X-Forwarded-For')

  return real
}
