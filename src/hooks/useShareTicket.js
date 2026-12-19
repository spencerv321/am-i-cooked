import { useState } from 'react'
import { getCopyText, canNativeShare, nativeShare } from '../lib/shareText'
import { trackEvent } from '../lib/api'

// Shares a job result: the native share sheet where there is one, otherwise the clipboard.
// `action` is the analytics event, so each button on the page is counted separately.
// Returns [shared, share]; `shared` turns true for 2.5s after a successful share.
export function useShareTicket(action, { jobTitle, score, status, percentile }) {
  const [shared, setShared] = useState(false)

  const share = async () => {
    trackEvent(action)
    if (canNativeShare()) {
      if (!(await nativeShare(jobTitle, score, status, percentile))) return
    } else {
      const text = getCopyText(jobTitle, score, status, percentile)
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        const textarea = document.createElement('textarea')
        textarea.value = text
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
    }
    setShared(true)
    setTimeout(() => setShared(false), 2500)
  }

  return [shared, share]
}
