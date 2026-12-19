import RichText from './RichText'

// Turn a half-streamed SVG into a valid one by cutting at the last complete tag
// and closing whatever is still open, so the drawing builds up shape by shape.
function completeSvg(source) {
  const start = source.indexOf('<svg')
  if (start === -1) return null
  const end = source.indexOf('</svg>')
  const svg = end !== -1 ? source.slice(start, end + 6) : source.slice(start, source.lastIndexOf('>') + 1)
  if (!svg) return null

  const open = []
  for (const [, closing, name, selfClosing] of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)[^>]*?(\/?)>/g)) {
    if (closing) open.pop()
    else if (!selfClosing) open.push(name)
  }
  const closed = svg + open.reverse().map(name => `</${name}>`).join('')
  return closed.includes('xmlns=') ? closed : closed.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
}

export default function LiveDrawing({ text }) {
  const svg = completeSvg(text)
  const end = text.indexOf('</svg>')
  const note = end === -1 ? '' : text.slice(end + 6).replace(/^\s*```/, '').trim()
  return (
    <div className="space-y-4">
      {/* An <img> can't run scripts or load anything external, so model output is safe to show here */}
      {svg && (
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
          alt="Logo drawn by Claude for Night Heron"
          className="w-full max-w-md mx-auto aspect-square rounded-lg bg-black"
        />
      )}
      {note && <RichText text={note} />}
    </div>
  )
}
