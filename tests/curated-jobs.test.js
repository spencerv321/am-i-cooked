import { describe, it, expect } from 'vitest'
import { SEED_JOBS, CURATED_TITLES, CURATED_SLUGS, isPublicTitle } from '../server/curatedJobs.js'
import { slugify } from '../server/seo.js'

describe('curated jobs', () => {
  it('slugs match the ones used for /jobs pages', () => {
    for (const t of CURATED_TITLES) expect(CURATED_SLUGS.has(slugify(t))).toBe(true)
    expect(SEED_JOBS.length).toBeGreaterThan(200)
  })

  it('allows real jobs in any case and rejects everything else', () => {
    expect(isPublicTitle('PLUMBER ')).toBe(true)
    expect(isPublicTitle('software developer')).toBe(true)
    expect(isPublicTitle('shrek sex slave')).toBe(false)
    expect(isPublicTitle('https://spam.example')).toBe(false)
  })

  it('blocks whole words only in company names', () => {
    expect(isPublicTitle('Essex Water', 'company')).toBe(true)
    expect(isPublicTitle('Spice House', 'company')).toBe(true)
    expect(isPublicTitle('porn stars inc', 'company')).toBe(false)
    expect(isPublicTitle('PDQ', 'company')).toBe(false)
  })
})
