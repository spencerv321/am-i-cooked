import { useState, useEffect, useRef } from 'react'
import { trackEvent } from '../lib/api'
import { runWatch, reactWatch } from './watchApi'
import RichText from './RichText'
import LiveDrawing from './LiveDrawing'

const VOTES = {
  cooked: { emoji: '💀', label: 'Cooked', hint: 'I\'d use this', event: 'watch_vote_cooked' },
  not_close: { emoji: '🧊', label: 'Not even close', hint: 'My job is safe', event: 'watch_vote_not_close' },
}

const IDLE = { phase: 'idle', runId: null, thinking: '', text: '', seconds: 0, error: null }

export default function WatchStage({ job, onStart, onPickAnother }) {
  const [run, setRun] = useState(IDLE) // phase: idle | running | done
  const workRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  // Clock runs while Claude works; the server's own timing replaces it at the end
  useEffect(() => {
    if (run.phase !== 'running') return
    const started = Date.now()
    const timer = setInterval(() => setRun(r => r.phase === 'running' ? { ...r, seconds: (Date.now() - started) / 1000 } : r), 100)
    return () => clearInterval(timer)
  }, [run.phase])

  const start = async () => {
    onStart()
    const controller = new AbortController()
    abortRef.current = controller
    setRun({ ...IDLE, phase: 'running' })
    requestAnimationFrame(() => workRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    try {
      await runWatch(job.id, event => {
        if (controller.signal.aborted) return
        setRun(r => {
          if (event.t === 'run') return { ...r, runId: event.id }
          if (event.t === 'think') return { ...r, thinking: r.thinking + event.v }
          if (event.t === 'text') return { ...r, text: r.text + event.v }
          if (event.t === 'done') return { ...r, phase: 'done', seconds: event.ms / 1000 }
          return r
        })
      }, controller.signal)
      trackEvent('watch_complete')
    } catch (err) {
      if (!controller.signal.aborted) setRun({ ...IDLE, error: err.message })
    }
  }

  const started = run.phase !== 'idle'

  return (
    <>
      <p className="text-gray-400"><span aria-hidden="true">{job.emoji}</span> {job.title}</p>
      <h1 className="mt-1 text-3xl sm:text-5xl font-black text-white tracking-tight text-balance">{job.task}</h1>

      <div className="mt-6 sm:mt-8 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-10 items-start">
        <section className="lg:sticky lg:top-6">
          <h2 className="text-sm text-gray-400 mb-2">{job.inputLabel}</h2>
          <div className={`rounded-lg bg-[#f4f1ea] text-[#26231d] p-4 whitespace-pre-wrap break-words ${
            job.inputMono ? 'font-mono text-[11px] sm:text-[13px] leading-relaxed overflow-x-auto !whitespace-pre' : 'text-[15px] leading-relaxed'
          }`}>{job.input}</div>
          <p className="mt-2 text-xs text-gray-500">People, companies and numbers are made up.</p>
        </section>

        <section ref={workRef} className={`scroll-mt-4 ${started ? 'min-h-svh lg:min-h-0' : ''}`}>
          {!started && (
            <div className="rounded-lg border border-dark-border bg-dark-card p-5 sm:p-8">
              <p className="text-white text-lg font-semibold text-pretty">Think about how you&rsquo;d do this one. Then let Claude try.</p>
              <button onClick={start} className="mt-5 w-full sm:w-auto bg-white text-black font-bold rounded-lg px-6 py-3 hover:bg-gray-200 transition-colors cursor-pointer">
                Watch it work
              </button>
              {run.error && <p role="alert" className="mt-4 text-red-400">{run.error}</p>}
            </div>
          )}

          {started && (
            <>
              <div className="flex items-baseline justify-between mb-2 text-sm">
                <h2 className="text-gray-400">{run.phase === 'done' ? 'Claude\'s work' : run.text ? 'Claude is writing' : 'Claude is thinking'}</h2>
                <span className="font-mono tabular-nums text-warning">{run.seconds.toFixed(1)}s</span>
              </div>
              <div className="rounded-lg border border-dark-border bg-dark-card p-4 sm:p-6 min-h-64">
                <Thinking text={run.thinking} open={!run.text} />
                {run.text && (job.output === 'svg' ? <LiveDrawing text={run.text} /> : <RichText text={run.text} />)}
              </div>
              {run.phase === 'done' && <Verdict job={job} run={run} onAgain={start} onPickAnother={onPickAnother} />}
            </>
          )}
        </section>
      </div>
    </>
  )
}

// Live while Claude works, then folds away so the finished work leads
function Thinking({ text, open }) {
  const boxRef = useRef(null)
  useEffect(() => {
    if (open && boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [text, open])

  if (open) {
    return <div ref={boxRef} className="max-h-72 overflow-y-auto whitespace-pre-line text-[15px] leading-relaxed text-gray-400">{text || 'Reading the brief…'}</div>
  }
  if (!text) return null
  return (
    <details className="mb-4 text-sm text-gray-400">
      <summary className="cursor-pointer hover:text-white py-1">See how it thought it through</summary>
      <p className="mt-2 whitespace-pre-line leading-relaxed">{text}</p>
    </details>
  )
}

function Verdict({ job, run, onAgain, onPickAnother }) {
  const [vote, setVote] = useState(null)
  const [tally, setTally] = useState(null)
  const [error, setError] = useState(null)
  const [shared, setShared] = useState(false)

  const cast = async choice => {
    setError(null)
    try {
      setTally(await reactWatch(job.id, run.runId, choice))
      setVote(choice)
      trackEvent(VOTES[choice].event)
    } catch (err) {
      setError(err.message)
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/watch/${job.id}?ref=copy`
    const text = `I watched AI ${job.shareNoun} in ${Math.round(run.seconds)} seconds. My verdict: ${VOTES[vote].label.toLowerCase()} ${VOTES[vote].emoji} What's yours?`
    // Share sheet on phones, clipboard on computers
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Watch AI do your job', text, url: url.replace('ref=copy', 'ref=native') }) } catch { return }
    } else if (!await copy(`${text}\n${url}`)) {
      setError('Couldn\'t copy. Copy the address from your browser instead.')
      return
    }
    setShared(true)
    setTimeout(() => setShared(false), 2500)
    trackEvent('watch_share')
    reactWatch(job.id, run.runId, 'share').catch(() => {})
  }

  if (!vote) {
    return (
      <div className="mt-6">
        <h2 className="text-xl font-bold text-white text-balance">{job.title}s, be honest. Is this good enough?</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {Object.entries(VOTES).map(([key, v]) => (
            <button key={key} onClick={() => cast(key)} className="rounded-lg border border-gray-600 bg-dark-card px-3 py-4 hover:border-white hover:bg-white/5 transition-colors cursor-pointer">
              <span className="block text-2xl" aria-hidden="true">{v.emoji}</span>
              <span className="block mt-1 font-bold text-white">{v.label}</span>
              <span className="block text-sm text-gray-400">{v.hint}</span>
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-red-400">{error}</p>}
      </div>
    )
  }

  const total = tally.cooked + tally.not_close
  return (
    <div className="mt-6" role="status">
      <h2 className="text-2xl font-black text-white">{VOTES[vote].emoji} {VOTES[vote].label}</h2>
      <p className="mt-1 text-gray-400">
        {total > 1
          ? `${tally[vote]} of ${total} people said the same.`
          : 'You\'re the first to vote on this one.'}{' '}
        <button onClick={() => cast(vote === 'cooked' ? 'not_close' : 'cooked')} className="underline hover:text-white cursor-pointer">Change my vote</button>
      </p>
      <button onClick={share} className={`mt-5 w-full font-bold py-3 rounded-lg transition-colors cursor-pointer ${shared ? 'bg-green-500/20 text-green-400' : 'bg-white text-black hover:bg-gray-200'}`}>
        {shared ? 'Link ready to send' : 'Send this to a coworker'}
      </button>
      <div className="mt-3 flex justify-center gap-6 text-sm text-gray-400">
        <button onClick={onAgain} className="py-2 hover:text-white cursor-pointer">Run it again</button>
        <button onClick={onPickAnother} className="py-2 hover:text-white cursor-pointer">Try another job</button>
      </div>
      {error && <p role="alert" className="mt-3 text-red-400">{error}</p>}
    </div>
  )
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard API needs https or localhost; this covers testing over the local network
    const el = document.createElement('textarea')
    el.value = text
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    el.remove()
    return ok
  }
}
