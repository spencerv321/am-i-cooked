import { useState, useEffect, useRef, useCallback } from 'react'
import { trackEvent } from '../lib/api'
import { fetchWatchJobs } from './watchApi'
import WatchStage from './WatchStage'
import Footer from '../components/Footer'

const jobFromPath = () => window.location.pathname.split('/')[2] || null

export default function WatchPage() {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState(null)
  const [jobId, setJobId] = useState(jobFromPath)
  const loaded = useRef(false)

  const load = useCallback(() => {
    fetchWatchJobs().then(setJobs).catch(err => setError(err.message))
  }, [])

  useEffect(() => {
    if (!loaded.current) { loaded.current = true; load() }
    const onPop = () => setJobId(jobFromPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [load])

  const go = id => {
    window.history.pushState({}, '', id ? `/watch/${id}` : '/watch')
    setJobId(id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const job = jobs?.find(j => j.id === jobId)
  useEffect(() => {
    document.title = job ? `${job.title}: watch AI do your job | Am I Cooked?` : 'Watch AI do your job | Am I Cooked?'
  }, [job])

  return (
    <div className="min-h-screen bg-dark font-display text-gray-300 flex flex-col px-4 py-6 sm:py-10">
      <main className="w-full max-w-5xl mx-auto flex-1">
        <nav className="flex items-center justify-between mb-8 sm:mb-12 text-sm">
          <a href="/" className="font-bold text-white py-2">Am I Cooked?</a>
          {job && <button onClick={() => go(null)} className="text-gray-400 hover:text-white transition-colors cursor-pointer py-2">All jobs</button>}
        </nav>

        {error && (
          <p className="text-gray-300">{error}{' '}
            <button onClick={() => { setError(null); load() }} className="underline text-white cursor-pointer">Try again</button>
          </p>
        )}

        {jobs && (job
          ? <WatchStage key={job.id} job={job} onPickAnother={() => go(null)} onStart={() => trackEvent('watch_start')} />
          : <Picker jobs={jobs} onPick={go} />)}
      </main>
      <Footer />
    </div>
  )
}

function Picker({ jobs, onPick }) {
  return (
    <>
      <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight text-balance">Watch AI do your job</h1>
      <p className="mt-4 text-lg text-gray-400 max-w-xl text-pretty">
        Pick your job. Claude does one real task from it, live. You decide if it&rsquo;s any good.
      </p>
      <ul className="mt-8 sm:mt-10 grid sm:grid-cols-2 gap-x-8 border-t border-dark-border">
        {jobs.map(job => (
          <li key={job.id} className="border-b border-dark-border">
            <button onClick={() => onPick(job.id)} className="group w-full flex items-center gap-4 py-4 text-left cursor-pointer">
              <span className="text-2xl w-8 text-center" aria-hidden="true">{job.emoji}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-white font-semibold group-hover:text-warning transition-colors">{job.title}</span>
                <span className="block text-sm text-gray-400">{job.task}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
