import Ticket from './Ticket'
import ActionButtons from './ActionButtons'

function AnimateIn({ delay = 0, children }) {
  return (
    <div
      className="opacity-0 animate-slide-up w-full"
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

export default function ResultCard({ data, jobTitle, onReset, onShowLeaderboard, onSwitchToCompany }) {
  return (
    <div className="max-w-md w-full flex flex-col items-center gap-6 pb-24">
      <Ticket data={data} jobTitle={jobTitle} />

      <AnimateIn delay={1400}>
        <ActionButtons jobTitle={jobTitle} score={data.score} status={data.status} percentile={data.percentile} onReset={onReset} onShowLeaderboard={onShowLeaderboard} />
      </AnimateIn>

      {onSwitchToCompany && (
        <AnimateIn delay={1600}>
          <button
            onClick={onSwitchToCompany}
            className="w-full text-center text-gray-500 hover:text-gray-300 text-xs font-mono transition-colors cursor-pointer"
          >
            🏢 Is your COMPANY cooked? Check now →
          </button>
        </AnimateIn>
      )}
    </div>
  )
}
