import { useState, useEffect, useRef } from 'react'
import { trackEvent } from '../lib/api'
import { slugify } from '../lib/friend'

// Where people land from a shared /r/ link: the sharer's ticket (the same image the
// link preview showed) and one thing to do — put in your own order.
export default function FriendLanding({ friend, onSubmit, onGoHome }) {
  const [input, setInput] = useState('')
  const viewSent = useRef(false)

  useEffect(() => {
    if (viewSent.current) return
    viewSent.current = true
    trackEvent('friend_landing_view')
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!input.trim()) return
    trackEvent('friend_landing_submit')
    onSubmit(input.trim())
  }

  const ticketUrl = `/api/og?title=${encodeURIComponent(friend.title)}&score=${friend.score}&v=3`

  return (
    <div className="flex flex-col items-center text-center max-w-lg w-full animate-fade-in">
      <p className="text-gray-400 text-base sm:text-lg mb-3">Your friend&rsquo;s order is up.</p>
      <img
        src={ticketUrl}
        alt={`Kitchen ticket: ${friend.title} scored ${friend.score} out of 100`}
        width="1200"
        height="630"
        className="w-full h-auto rounded-lg mb-6"
      />
      <h1 className="text-4xl sm:text-5xl font-black tracking-tight uppercase text-balance mb-2">
        How cooked are you?
      </h1>
      <p className="text-gray-400 text-base sm:text-lg text-balance mb-5">
        They got {friend.score}. Put in your job and see who burns first.
      </p>

      <form onSubmit={handleSubmit} className="w-full flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter your job title..."
          aria-label="Your job title"
          maxLength={80}
          className="flex-1 bg-dark-card border border-dark-border rounded-lg px-4 py-3 text-white placeholder-gray-500 font-mono text-base focus:outline-none focus:border-gray-500 transition-colors"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="bg-white text-black font-bold px-6 py-3 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed text-sm sm:text-base whitespace-nowrap cursor-pointer"
        >
          Find Out →
        </button>
      </form>

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 mt-5 text-sm font-mono text-gray-400">
        <a
          href={`/jobs/${slugify(friend.title)}`}
          onClick={() => trackEvent('friend_landing_see_job')}
          className="py-2 hover:text-white transition-colors"
        >
          Why did they get {friend.score}?
        </a>
        <button type="button" onClick={onGoHome} className="py-2 hover:text-white transition-colors cursor-pointer">
          What is this?
        </button>
      </div>
    </div>
  )
}
