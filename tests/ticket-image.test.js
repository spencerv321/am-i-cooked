import { describe, it, expect } from 'vitest'
import { generateOgImage } from '../server/share.js'
import { ticketMarkup } from '../server/ticketImage.js'
import { TICKET_COPY } from '../shared/ticketCopy.js'
import { scoreToStatus } from '../server/scoring.js'

// ogImageHandler hides render errors behind a static fallback image, so a broken
// ticket would go unnoticed in production. Render the real thing here.
const isPng = (buf) => buf.subarray(1, 4).toString() === 'PNG'

describe('job ticket share image', () => {
  it.each([0, 20, 21, 40, 41, 60, 61, 80, 81, 100])('renders with the right copy at score %i', async (score) => {
    const copy = TICKET_COPY[scoreToStatus(score)]
    expect(copy).toBeDefined()
    expect(JSON.stringify(ticketMarkup('plumber', score))).toContain(copy.extra.toUpperCase())
    expect(isPng(await generateOgImage('plumber', score, 50))).toBe(true)
  })

  it.each(['x'.repeat(100), 'développeur', '软件工程师', '🧑‍🍳 chef'])('renders unusual title %s', async (title) => {
    expect(isPng(await generateOgImage(title, 56))).toBe(true)
  })
})
