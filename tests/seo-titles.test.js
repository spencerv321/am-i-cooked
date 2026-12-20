import { describe, it, expect } from 'vitest'
import { slugToTitle, lowerTitle } from '../server/seo.js'

describe('job page titles', () => {
  it('keeps acronyms capitalised', () => {
    expect(slugToTitle('hvac-technician')).toBe('HVAC Technician')
    expect(slugToTitle('nba-player')).toBe('NBA Player')
    expect(slugToTitle('plumber')).toBe('Plumber')
    expect(slugToTitle('not-curated')).toBe('Not Curated')
  })

  it('lowercases everything else mid-sentence', () => {
    expect(lowerTitle('HVAC Technician')).toBe('HVAC technician')
    expect(lowerTitle('DevOps Engineer')).toBe('DevOps engineer')
    expect(lowerTitle('Nurse')).toBe('nurse')
  })
})
