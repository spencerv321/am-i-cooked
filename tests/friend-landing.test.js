import { describe, it, expect } from 'vitest'
import { sharePageHandler } from '../server/share.js'
import { slugify as serverSlugify } from '../server/seo.js'
import { parseFriend, friendVerdict, slugify } from '../src/lib/friend.js'

function landingFor(title, score, query = {}) {
  let url
  sharePageHandler(
    { params: { title, score, status: 'raw' }, query, get: () => 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1' },
    { redirect: (_code, to) => { url = new URL(to) } },
  )
  return url
}

describe('shared job link landing', () => {
  it("carries the sharer's job and score through the redirect, and never runs their job", () => {
    const url = landingFor('c++ developer', '54', { ref: 'copy' })
    expect(url.searchParams.get('job')).toBeNull()
    expect(url.searchParams.get('ref')).toBe('copy')
    expect(parseFriend(url.searchParams)).toEqual({ title: 'c++ developer', score: 54 })
  })

  it('keeps a score of 0', () => {
    expect(parseFriend(landingFor('monk', '0').searchParams)).toEqual({ title: 'monk', score: 0 })
  })

  it('rejects a missing or junk score', () => {
    expect(parseFriend(new URLSearchParams('friend=plumber'))).toBeNull()
    expect(parseFriend(new URLSearchParams('friend=plumber&score=lots'))).toBeNull()
    expect(parseFriend(new URLSearchParams('score=40'))).toBeNull()
  })

  it('says who is more cooked', () => {
    const friend = { title: 'plumber', score: 11 }
    expect(friendVerdict(friend, 51)).toContain("You're 40 points more cooked")
    expect(friendVerdict(friend, 10)).toContain("They're 1 point more cooked")
    expect(friendVerdict(friend, 11)).toContain('also got 11')
  })

  it('links to the same job page slug the server uses', () => {
    for (const t of ['Plumber', 'UI/UX Designer', 'c++ developer', ' Nurse  Practitioner ']) {
      expect(slugify(t)).toBe(serverSlugify(t))
    }
  })
})
