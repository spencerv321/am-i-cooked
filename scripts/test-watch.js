// Run "Watch AI do your job" tasks from the command line and time them. Live API (pennies).
//   node scripts/test-watch.js [--jobs=a,b] [--model=claude-haiku-5-5] [--effort=low] [--thinking=disabled] [--out=dir]
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import Anthropic from '@anthropic-ai/sdk'
import { loadEnv } from './lib/env.js'
import { WATCH_JOBS, WATCH_MODEL, watchRequest } from '../server/watchJobs.js'

loadEnv()
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')))
const model = args.model || WATCH_MODEL
const effort = args.effort // undefined = the production setting
const ids = args.jobs?.split(',')
const PRICES = { // $ per million tokens: [input, output]
  'claude-haiku-5-5': [0.1, 0.5], 'claude-sonnet-5-5': [2, 10], 'claude-opus-5-5': [4, 20],
}

const client = new Anthropic()
if (args.out) mkdirSync(args.out, { recursive: true })

let spend = 0
await Promise.all(WATCH_JOBS.filter(j => !ids || ids.includes(j.id)).map(async job => {
  const started = Date.now()
  let firstText = null
  const stream = client.messages.stream(watchRequest(job, { model, ...(effort && { effort }), ...(args.thinking && { thinking: { type: args.thinking } }) }))
  stream.on('text', () => { firstText ??= Date.now() - started })
  const msg = await stream.finalMessage()
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
  const [pi, po] = PRICES[model] || [0, 0]
  const cost = (msg.usage.input_tokens * pi + msg.usage.output_tokens * po) / 1e6
  spend += cost
  console.log(`${job.id.padEnd(18)} ${model} ${effort || 'default'}  first=${firstText}ms total=${Date.now() - started}ms ` +
    `out=${msg.usage.output_tokens} words=${text.split(/\s+/).length} stop=${msg.stop_reason} $${cost.toFixed(5)}`)
  if (args.out) writeFileSync(join(args.out, `${job.id}.md`), text)
}))
console.log(`spend $${spend.toFixed(4)}`)
