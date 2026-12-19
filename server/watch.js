// "Watch AI do your job" prototype: streams one fixed task per known job, then takes a vote.
// Votes live in memory only and reset on restart. Nothing here touches the database.
import { randomUUID } from 'crypto'
import { getClient, checkRateLimit, checkGlobalCap, logUsage, RATE_LIMIT_MESSAGES } from './api.js'
import { getClientIp } from './clientIp.js'
import { WATCH_JOBS, getWatchJob, publicWatchJob, watchRequest } from './watchJobs.js'

const MAX_RUNS = 5000
const runs = new Map() // runId -> { jobId, done, vote, shared }; a vote needs a finished run
const tallies = new Map(WATCH_JOBS.map(j => [j.id, { runs: 0, cooked: 0, not_close: 0, shares: 0 }]))

export function listWatchJobs(req, res) {
  res.json({ jobs: WATCH_JOBS.map(publicWatchJob) })
}

// Streams newline-delimited JSON: {t:'run'|'think'|'text'|'done'|'error', ...}
export async function runWatchJob(req, res) {
  const job = getWatchJob(req.params.id)
  if (!job) return res.status(404).json({ error: 'We don\'t have that job yet.' })

  const limitHit = checkRateLimit(getClientIp(req))
  if (limitHit) return res.status(429).json({ error: RATE_LIMIT_MESSAGES[limitHit] })
  const capHit = checkGlobalCap()
  if (capHit) {
    return res.status(capHit === 'daily' ? 503 : 429).json({
      error: capHit === 'daily'
        ? 'The kitchen is closed for the day. Come back tomorrow. 🍳'
        : 'Too many cooks in the kitchen! Try again in a minute. 🍳',
    })
  }

  res.set({
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  const send = obj => { if (!res.writableEnded && !res.destroyed) res.write(JSON.stringify(obj) + '\n') }

  const started = Date.now()
  const request = watchRequest(job)
  const stream = getClient().messages.stream(request)
  // Viewer left: stop paying for output nobody will see
  let gone = false
  res.on('close', () => { if (!res.writableFinished) { gone = true; stream.abort() } })

  const runId = randomUUID()
  runs.set(runId, { jobId: job.id, done: false, vote: null, shared: false })
  if (runs.size > MAX_RUNS) runs.delete(runs.keys().next().value)
  send({ t: 'run', id: runId })

  try {
    let thoughts = 0
    for await (const event of stream) {
      if (event.type === 'content_block_start' && event.content_block.type === 'thinking' && thoughts++) {
        send({ t: 'think', v: '\n\n' })
      }
      if (event.type !== 'content_block_delta') continue
      if (event.delta.type === 'thinking_delta' && event.delta.thinking) send({ t: 'think', v: event.delta.thinking })
      if (event.delta.type === 'text_delta') send({ t: 'text', v: event.delta.text })
    }
    const message = await stream.finalMessage()
    const ms = Date.now() - started
    logUsage(`watch:${job.id}`, message.model, message.usage, ms)
    if (message.stop_reason !== 'end_turn') throw new Error(`stopped early: ${message.stop_reason}`)

    const run = runs.get(runId)
    if (run) run.done = true
    tallies.get(job.id).runs++
    send({ t: 'done', ms })
  } catch (err) {
    if (gone) return
    console.error(`[watch] ${job.id} failed:`, err.status || '', err.message)
    send({ t: 'error', message: 'Claude dropped the pan. Please try that again.' })
  }
  res.end()
}

// Body: { runId, action: 'cooked' | 'not_close' | 'share' }. One vote per finished run; it can be changed.
export function reactToWatchJob(req, res) {
  const { runId, action } = req.body || {}
  const run = typeof runId === 'string' ? runs.get(runId) : null
  if (!run || run.jobId !== req.params.id || !run.done || !['cooked', 'not_close', 'share'].includes(action)) {
    return res.status(400).json({ error: 'That vote didn\'t count. Run the task again and retry.' })
  }

  const tally = tallies.get(run.jobId)
  if (action === 'share') {
    if (!run.shared) tally.shares++
    run.shared = true
  } else {
    if (run.vote) tally[run.vote]--
    run.vote = action
    tally[action]++
  }
  // The log is the only record that survives a restart, so keep it complete
  console.log(`[watch] ${action} job=${run.jobId} runs=${tally.runs} cooked=${tally.cooked} not_close=${tally.not_close} shares=${tally.shares}`)
  res.json({ cooked: tally.cooked, not_close: tally.not_close })
}
