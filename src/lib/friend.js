// Reads the sharer's job and score from ?friend=&score= (set by the /r/ redirect in
// server/share.js). Returns null when either is missing or unusable.
export function parseFriend(params) {
  const title = (params.get('friend') || '').trim().slice(0, 100)
  const raw = params.get('score')
  if (!title || !/^\d{1,3}$/.test(raw || '')) return null
  return { title, score: Math.min(100, Number(raw)) }
}

// One-line verdict shown above your own result after arriving from a friend's link.
export function friendVerdict(friend, score) {
  const diff = score - friend.score
  if (diff === 0) return `Your friend also got ${friend.score}. Cooked together, stay together.`
  if (diff > 0) return `Your friend got ${friend.score}. You're ${diff} ${diff === 1 ? 'point' : 'points'} more cooked.`
  return `Your friend got ${friend.score}. They're ${-diff} ${diff === -1 ? 'point' : 'points'} more cooked than you.`
}

// Same rule as slugify() in server/seo.js, for linking to /jobs/:slug
export function slugify(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
}
