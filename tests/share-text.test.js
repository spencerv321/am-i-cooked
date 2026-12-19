import { describe, it, expect } from 'vitest'
import { withArticle, getCopyText, getShareUrl, getLinkedInShareUrl } from '../src/lib/shareText.js'

describe('withArticle()', () => {
  it.each([
    'accountant', 'Electrician', 'industrial designer', 'optometrist', 'underwriter', 'usher',
    'umpire', 'uninsured claims adjuster', 'HR manager', 'hvac technician', 'SEO specialist', 'rn', 'x-ray technician', 'honor guard',
  ])('an %s', (title) => expect(withArticle(title)).toBe(`an ${title}`))

  it.each([
    'plumber', 'software engineer', 'UX designer', 'ui developer', 'union rep', 'university professor',
    'urologist', 'utility worker', 'user researcher', 'Uber driver', 'European historian', 'one man band',
    'house painter', 'hospice nurse', 'researcher', 'mechanic',
  ])('a %s', (title) => expect(withArticle(title)).toBe(`a ${title}`))
})

it('uses the right article in every job share message', () => {
  expect(getCopyText('accountant', 72, 'Well Done', 71)).toContain('as an accountant')
  expect(decodeURIComponent(getShareUrl('accountant', 72, 'Well Done', 71))).toContain('as an accountant')
  expect(decodeURIComponent(getLinkedInShareUrl('accountant', 72, 'Well Done', 71))).toContain('as an accountant')
})
