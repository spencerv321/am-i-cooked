import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { WATCH_JOBS } from '../server/watchJobs.js'
import { renderWatchHtml } from '../server/watchPage.js'

// Runs against the real index.html so a change to its tags can't silently break previews
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf-8')

describe('watch link previews', () => {
  it.each([null, ...WATCH_JOBS])('replaces every preview tag', job => {
    const html = renderWatchHtml(index, job)
    const path = job ? `/watch/${job.id}` : '/watch'
    const headline = job ? `Watch AI ${job.shareNoun}` : 'Watch AI do your job'
    expect(html).toContain(`<title>${headline} | Am I Cooked?</title>`)
    expect(html).toContain(`<link rel="canonical" href="https://amicooked.io${path}" />`)
    expect(html.match(new RegExp(`content="${headline}"`, 'g'))).toHaveLength(2)
    expect(html.match(/content="https:\/\/amicooked\.io\/api\/og\/watch\?/g)).toHaveLength(2)
    expect(html).not.toContain('og-image.png')
    expect(html).toContain('<div id="root"></div>')
  })
})
