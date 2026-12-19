async function failure(res) {
  const data = await res.json().catch(() => ({}))
  return new Error(data.error || 'Something went wrong. Please try again.')
}

export async function fetchWatchJobs() {
  const res = await fetch('/api/watch')
  if (!res.ok) throw await failure(res)
  return (await res.json()).jobs
}

// Reads the newline-delimited JSON stream and hands each event to onEvent
export async function runWatch(jobId, onEvent, signal) {
  const res = await fetch(`/api/watch/${jobId}/run`, { method: 'POST', signal })
  if (!res.ok) throw await failure(res)

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line) continue
      const event = JSON.parse(line)
      if (event.t === 'error') throw new Error(event.message)
      if (event.t === 'done') finished = true
      onEvent(event)
    }
  }
  if (!finished) throw new Error('The connection dropped. Please try that again.')
}

export async function reactWatch(jobId, runId, action) {
  const res = await fetch(`/api/watch/${jobId}/react`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ runId, action }),
  })
  if (!res.ok) throw await failure(res)
  return res.json()
}
