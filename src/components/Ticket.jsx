import { useEffect, useState } from 'react'
import { useScoreAnimation } from '../hooks/useScoreAnimation'
import { useShareTicket } from '../hooks/useShareTicket'
import { fireCookedConfetti } from '../lib/confetti'
import { TICKET_COPY, percentileLine } from '../../shared/ticketCopy.js'

const COUNT_MS = 1900
const RISK_LABEL = { high: 'High', medium: 'Med', low: 'Low' }

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Divider() {
  return <hr className="border-0 border-t-2 border-dashed border-current my-4" />
}

function Row({ children, className = '' }) {
  return <div className={`flex justify-between gap-3 ${className}`}>{children}</div>
}

// The job result printed as a kitchen order ticket. Matches the share image
// (server/ticketImage.js); both read their jokes from shared/ticketCopy.js.
export default function Ticket({ data, jobTitle }) {
  const { score, status, status_emoji: emoji } = data
  const [reduced] = useState(prefersReducedMotion)
  const countMs = reduced ? 1 : COUNT_MS
  const shownScore = useScoreAnimation(score, countMs)
  const [stamped, setStamped] = useState(false)
  const [orderNumber, setOrderNumber] = useState(null)
  const [shared, share] = useShareTicket('share_ticket_top', { jobTitle, score, status, percentile: data.percentile })

  const { ink, extra } = TICKET_COPY[status] ?? TICKET_COPY['Medium']
  const standing = percentileLine(score, data.percentile)
  const atRisk = data.vulnerable_tasks ?? []
  const safe = data.safe_tasks ?? []

  // Stamp lands once the score stops counting. It also pins the final score, because
  // browsers pause the count (but not this timer) in a background tab.
  useEffect(() => {
    const timer = setTimeout(() => {
      setStamped(true)
      if (score >= 90 && !reduced) fireCookedConfetti()
    }, countMs + 100)
    return () => clearTimeout(timer)
  }, [score, countMs, reduced])

  useEffect(() => {
    fetch('/api/count')
      .then(res => res.json())
      .then(({ jobs }) => setOrderNumber(jobs || null))
      .catch(() => {})
  }, [])

  return (
    <div className="w-full">
      <div className="relative z-10 h-5 -mx-2 sm:-mx-6 bg-[#8b8e91] border-b-4 border-[#55585b] rounded-sm" />
      <div className="ticket-print">
        <article
          className={`ticket-paper px-5 sm:px-7 pt-6 pb-10 font-mono text-[13px] sm:text-sm leading-5 ${
            status === 'Fully Cooked' ? 'ticket-scorched' : ''
          } ${stamped ? 'ticket-shake' : ''}`}
        >
          <header className="text-center">
            <p className="font-display font-black text-2xl sm:text-3xl tracking-tight">AM I COOKED?</p>
            <p>Careers grilled to order</p>
          </header>
          <Divider />
          <Row className="uppercase">
            <span>{orderNumber ? `Order #${orderNumber.toLocaleString()}` : 'Order up'}</span>
            <span>Cook: Claude</span>
          </Row>
          <Divider />

          <h1 className="uppercase font-bold text-lg sm:text-xl leading-6 sm:leading-7 break-words"><span className="normal-case">1x</span> {jobTitle}</h1>
          <p className="uppercase pl-4">+ {extra}</p>

          <div className="flex items-center justify-between gap-3 mt-5 mb-4 min-h-24 sm:min-h-28">
            <span
              className={`font-display font-black tabular-nums tracking-tighter leading-none ${
                score === 100 ? 'text-[84px] sm:text-[112px]' : 'text-[100px] sm:text-[128px]'
              }`}
              aria-hidden="true"
            >
              {stamped ? score : shownScore}
            </span>
            <span className="sr-only">Score: {score} out of 100, {status}</span>
            {stamped && (
              <span
                className="ticket-stamp flex items-center gap-2 border-4 rounded-md px-3 py-2 font-display font-black uppercase text-xl sm:text-2xl leading-none"
                style={{ borderColor: ink, color: ink }}
                aria-hidden="true"
              >
                <span>{emoji}</span>
                <span>{status.split(' ').map(word => <span key={word} className="block">{word}</span>)}</span>
              </span>
            )}
          </div>

          <div className="uppercase">
            <Row><span>Ready in</span><span className="text-right">{data.timeline}</span></Row>
            {standing && <p>{standing}</p>}
          </div>
          <button
            type="button"
            onClick={share}
            className="mt-4 w-full rounded-md bg-[#1c1a17] hover:bg-[#3a362f] text-[#f6f1e3] font-bold py-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1a17]"
          >
            <span aria-live="polite">{shared ? '✓ Copied to clipboard!' : 'Share My Ticket'}</span>
          </button>
          <Divider />

          <h2 className="uppercase font-bold">Chef&rsquo;s note</h2>
          <p className="mt-1 text-sm sm:text-[15px] leading-6">{data.hot_take}</p>
          <Divider />

          <h2 className="uppercase font-bold text-[#b3261e]">86&rsquo;d or running low</h2>
          <p className="text-[#6b6355] text-xs">What AI is taking off your plate</p>
          <ul className="mt-2 space-y-1.5">
            {atRisk.map((item, i) => (
              <li key={i}>
                <Row>
                  <span>{item.task}</span>
                  <span className={`uppercase font-bold shrink-0 ${item.risk === 'high' ? 'text-[#b3261e]' : ''}`}>
                    {RISK_LABEL[item.risk] ?? item.risk}
                  </span>
                </Row>
              </li>
            ))}
          </ul>

          <h2 className="uppercase font-bold mt-6">Still on the menu</h2>
          <p className="text-[#6b6355] text-xs">What&rsquo;s safe, for now</p>
          <ul className="mt-2 space-y-2">
            {safe.map((item, i) => (
              <li key={i}>
                {item.task}
                {item.reason && <span className="block text-xs leading-4 text-[#6b6355]">{item.reason}</span>}
              </li>
            ))}
          </ul>
          <Divider />

          <p className="text-center">Gratuity not included.<br />Neither is severance.</p>
          <p className="text-center font-bold mt-3">amicooked.io</p>
        </article>
      </div>
    </div>
  )
}
