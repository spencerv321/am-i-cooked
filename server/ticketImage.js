// Job share image: the result printed as a kitchen order ticket hanging from a rail.
// Returns satori markup; share.js renders it to PNG. Text stays large because feeds
// shrink the 1200x630 image to about 500px wide.
import { Buffer } from 'buffer'
import { scoreToStatus, scoreToEmoji } from './scoring.js'

const WIDTH = 1200
const HEIGHT = 630
const RAIL = 40
const PAPER = { x: 90, y: 24, w: 1020, bottom: 596, tooth: 20 }
const INK = '#1c1a17'

// Keyed by status, so the score boundaries stay in scoring.js.
export const TICKET_COPY = {
  'Raw': { ink: '#1b7a3d', extra: 'RETURNED TO KITCHEN' },
  'Medium Rare': { ink: '#567a12', extra: 'SIDE OF NERVOUS LAUGHTER' },
  'Medium': { ink: '#b26a00', extra: 'SIDE OF IMPOSTER SYNDROME' },
  'Well Done': { ink: '#c2410c', extra: 'RUSH ORDER: UPDATED RESUME' },
  'Fully Cooked': { ink: '#b3261e', extra: 'TO-GO BOX FOR YOUR DESK' },
}

// The rail, the paper with its torn edge, and burn marks when the job is fully cooked.
function backdrop(scorched) {
  const { x, y, w, bottom, tooth } = PAPER
  const teeth = 34
  const step = w / teeth
  let edge = ''
  for (let i = 1; i <= teeth * 2; i++) {
    edge += ` L${(x + w - (i * step) / 2).toFixed(1)} ${i % 2 ? bottom : bottom - tooth}`
  }
  const paper = `M${x} ${y} H${x + w} V${bottom - tooth}${edge} Z`
  const burn = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#burn)"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<defs><clipPath id="paper"><path d="${paper}"/></clipPath>
<radialGradient id="burn"><stop offset="0" stop-color="#140b05"/><stop offset=".45" stop-color="#3a1d0c"/><stop offset=".7" stop-color="#a8662c" stop-opacity=".6"/><stop offset="1" stop-color="#d9a55f" stop-opacity="0"/></radialGradient></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="#0a0a0a"/>
<path d="${paper}" fill="#f6f1e3"/>
${scorched ? `<g clip-path="url(#paper)">${burn(x + w + 10, bottom, 95)}${burn(x, bottom + 10, 95)}${burn(x + w + 20, 250, 80)}${burn(x - 25, 190, 75)}</g>` : ''}
<rect width="${WIDTH}" height="${RAIL}" fill="#8b8e91"/><rect y="${RAIL - 8}" width="${WIDTH}" height="8" fill="#55585b"/>
</svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const el = (type, style, children) => ({ type, props: { style, children } })
const row = (style, children) => el('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...style }, children)
const dashes = () => el('div', { borderTop: `4px dashed ${INK}`, height: '0px', margin: '16px 0' }, '')

// Geist Mono is 0.6em per character; pick the largest size that fits the 900px column.
function itemSize(length) {
  if (length <= 26) return 56
  if (length <= 34) return 44
  return 32 // up to 46 characters on one line, then wraps to a second
}

export function ticketMarkup(title, score, percentile = null) {
  const status = scoreToStatus(score)
  const { ink, extra } = TICKET_COPY[status]
  const item = `1x ${title.toUpperCase()}`
  const footer = percentile == null
    ? 'GRATUITY NOT INCLUDED'
    : score >= 50
      ? `MORE COOKED THAN ${percentile}% OF JOBS`
      : `SAFER THAN ${100 - percentile}% OF JOBS`

  return el('div', { display: 'flex', width: '100%', height: '100%', fontFamily: 'Geist Mono, Inter', fontWeight: 700, color: INK }, [
    { type: 'img', props: { src: backdrop(status === 'Fully Cooked'), width: WIDTH, height: HEIGHT, style: { position: 'absolute', top: 0, left: 0 } } },
    el('div', {
      position: 'absolute', left: PAPER.x, top: RAIL, width: PAPER.w, height: PAPER.bottom - PAPER.tooth - RAIL,
      boxSizing: 'border-box', padding: '24px 60px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    }, [
      el('div', { display: 'flex', flexDirection: 'column' }, [
        row({ fontSize: 30 }, [
          el('span', { fontFamily: 'Inter', fontWeight: 900, fontSize: 36 }, 'AM I COOKED?'),
          el('span', {}, 'COOK: CLAUDE'),
        ]),
        dashes(),
        el('div', { display: 'block', fontSize: itemSize(item.length), lineHeight: 1.2, lineClamp: 2, wordBreak: 'break-word' }, item),
        el('div', { fontSize: 30, marginTop: 4, paddingLeft: 36 }, `+ ${extra}`),
      ]),
      row({}, [
        el('span', { fontFamily: 'Inter', fontWeight: 900, fontSize: score === 100 ? 170 : 210, lineHeight: 0.9, letterSpacing: '-8px' }, String(score)),
        el('div', {
          display: 'flex', alignItems: 'center', gap: 16, border: `8px solid ${ink}`, borderRadius: 12, padding: '10px 24px',
          color: ink, fontFamily: 'Inter', fontWeight: 900, fontSize: 54, transform: 'rotate(-7deg)',
        }, [el('span', {}, scoreToEmoji(score)), el('span', { whiteSpace: 'nowrap' }, status.toUpperCase())]),
      ]),
      el('div', { display: 'flex', flexDirection: 'column' }, [
        dashes(),
        row({ fontSize: 28 }, [el('span', {}, footer), el('span', {}, 'amicooked.io')]),
      ]),
    ]),
  ])
}
