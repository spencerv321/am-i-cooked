// Kitchen-ticket copy used by both the share image (server/ticketImage.js) and the
// result page (src/components/Ticket.jsx). Keyed by status, so the score boundaries
// stay in server/scoring.js. Keep this file free of Node and browser APIs.
export const TICKET_COPY = {
  'Raw': { ink: '#1b7a3d', extra: 'Returned to kitchen' },
  'Medium Rare': { ink: '#567a12', extra: 'Side of nervous laughter' },
  'Medium': { ink: '#b26a00', extra: 'Side of imposter syndrome' },
  'Well Done': { ink: '#c2410c', extra: 'Rush order: updated resume' },
  'Fully Cooked': { ink: '#b3261e', extra: 'To-go box for your desk' },
}

export function percentileLine(score, percentile) {
  if (percentile == null) return null
  return score >= 50
    ? `More cooked than ${percentile}% of jobs`
    : `Safer than ${100 - percentile}% of jobs`
}
