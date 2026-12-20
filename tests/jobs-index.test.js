import { describe, it, expect } from 'vitest'
import { buildMenu, renderJobsIndex, createJobsIndexHandler } from '../server/jobsIndex.js'
import { computeScore } from '../server/scoring.js'

const dims = (routine, physical) => ({
  routine_data_text: routine, structured_rule_analysis: 0, content_creation: 0, novel_problem_solving: 0,
  physical_and_environmental: physical, interpersonal_emotional: 0,
})
const rows = [
  { slug: 'hvac-technician', dimensions: dims(10, 90) },
  { slug: 'data-entry-clerk', dimensions: dims(100, 0) },
  { slug: 'the-abstract-concept-of-air', dimensions: dims(50, 50) },
  { slug: 'plumber', dimensions: null },
]

function call(handler) {
  const res = { code: 200, headers: {}, status(c) { this.code = c; return this }, set(k, v) { this.headers[k] = v; return this }, type() { return this }, send(b) { this.body = b } }
  return handler({}, res).then(() => res)
}

describe('jobs menu', () => {
  it('lists curated jobs only, most cooked first, with page scores and proper capitals', () => {
    const menu = buildMenu(rows)
    expect(menu.map(s => s.status)).toEqual(['Fully Cooked', 'Raw'])
    expect(menu.flatMap(s => s.jobs)).toEqual([
      { slug: 'data-entry-clerk', title: 'Data Entry Clerk', score: computeScore(dims(100, 0)) },
      { slug: 'hvac-technician', title: 'HVAC Technician', score: computeScore(dims(10, 90)) },
    ])
  })

  it('links every job', () => {
    const html = renderJobsIndex(buildMenu(rows))
    expect(html).toContain('href="/jobs/hvac-technician"')
    expect(html).toContain('href="/jobs/data-entry-clerk"')
    expect(html).not.toContain('abstract')
  })

  it('returns a retryable error when the database is down', async () => {
    const res = await call(createJobsIndexHandler({ query: async () => { throw new Error('down') } }))
    expect(res.code).toBe(503)
    expect(res.headers['Retry-After']).toBe('60')
  })
})
