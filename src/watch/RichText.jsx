// Small renderer for the formatting the watch prompts allow: headings, lists, tables,
// code, quotes, bold, and ~~deleted~~ / ++inserted++ for redlines. Copes with half-streamed text.
const INLINE = /(`[^`]+`|\*\*[^*]+?\*\*|~~[^~]+?~~|\+\+[^+]+?\+\+|\*[^*\s][^*]*?\*)/g

function inline(text) {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part
    if (part[0] === '`') return <code key={i} className="font-mono text-[0.9em] bg-white/10 rounded px-1">{part.slice(1, -1)}</code>
    if (part.startsWith('**')) return <strong key={i} className="text-white font-semibold">{inline(part.slice(2, -2))}</strong>
    if (part.startsWith('~~')) return <del key={i} className="text-red-400 decoration-red-400">{part.slice(2, -2)}</del>
    if (part.startsWith('++')) return <ins key={i} className="text-green-400 decoration-green-400 underline-offset-2">{part.slice(2, -2)}</ins>
    return <em key={i}>{part.slice(1, -1)}</em>
  })
}

const isTable = line => /^\s*\|/.test(line)
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
const isNumeric = cell => /^[(\-+$]*[\d,]+(\.\d+)?\)?$/.test(cell.replace(/\*\*/g, ''))

function Table({ lines }) {
  const rows = lines.map(cells).filter(r => !r.every(c => /^:?-*:?$/.test(c) && c !== '') || r.length === 0)
  const [head, ...body] = rows
  return (
    <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>{head.map((c, i) => <th key={i} className="text-left align-bottom font-semibold text-gray-400 border-b border-gray-600 py-2 pr-4 last:pr-0">{inline(c)}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((row, r) => (
            <tr key={r}>
              {row.map((c, i) => (
                <td key={i} className={`align-top border-b border-dark-border py-2 pr-4 last:pr-0 ${isNumeric(c) ? 'tabular-nums whitespace-nowrap' : ''}`}>{inline(c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function RichText({ text }) {
  const lines = text.split('\n')
  const blocks = []
  let i = 0
  const take = test => {
    const start = i
    while (i < lines.length && test(lines[i])) i++
    return lines.slice(start, i)
  }

  while (i < lines.length) {
    const line = lines[i]
    const key = i
    const heading = line.match(/^#{1,4}\s+(.*)/)
    if (!line.trim() || /^\s*-{3,}\s*$/.test(line)) {
      i++
    } else if (line.trim().startsWith('```')) {
      i++
      const code = take(l => !l.trim().startsWith('```'))
      i++
      blocks.push(<pre key={key} className="overflow-x-auto rounded-lg bg-black border border-dark-border p-3 text-[13px] leading-relaxed font-mono text-gray-200">{code.join('\n')}</pre>)
    } else if (heading) {
      i++
      blocks.push(<h3 key={key} className="text-white font-bold text-lg leading-snug pt-2 first:pt-0">{inline(heading[1])}</h3>)
    } else if (isTable(line)) {
      blocks.push(<Table key={key} lines={take(isTable)} />)
    } else if (/^\s*>/.test(line)) {
      const quote = take(l => /^\s*>/.test(l)).map(l => l.replace(/^\s*>\s?/, '')).join('\n')
      blocks.push(<div key={key} className="rounded-lg bg-white/5 p-4"><RichText text={quote} /></div>)
    } else if (/^\s*[-*]\s/.test(line)) {
      const items = take(l => /^\s*[-*]\s/.test(l))
      blocks.push(<ul key={key} className="list-disc pl-5 space-y-1.5 marker:text-gray-500">{items.map((l, n) => <li key={n}>{inline(l.replace(/^\s*[-*]\s+/, ''))}</li>)}</ul>)
    } else if (/^\s*\d+[.)]\s/.test(line)) {
      const items = take(l => /^\s*\d+[.)]\s/.test(l))
      blocks.push(<ol key={key} start={parseInt(line)} className="list-decimal pl-5 space-y-1.5 marker:text-gray-500">{items.map((l, n) => <li key={n}>{inline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>)}</ol>)
    } else {
      const para = [lines[i++]]
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*[-*]\s|\s*\d+[.)]\s|\s*\||\s*>|\s*```)/.test(lines[i])) para.push(lines[i++])
      blocks.push(<p key={key} className="whitespace-pre-line">{inline(para.join('\n').replace(/ {2,}\n/g, '\n'))}</p>)
    }
  }
  return <div className="space-y-4 leading-relaxed text-gray-300 text-[15px] break-words">{blocks}</div>
}
