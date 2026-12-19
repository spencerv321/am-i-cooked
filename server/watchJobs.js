// "Watch AI do your job" prototype — 10 hand-written jobs, one real task each.
// Side-effect-free so scripts/test-watch.js can import it.
//
// Every person, company and figure here is fictional. Several inputs carry a
// deliberate catch that someone in the job would look for first (noted per job):
// that catch is what makes the output worth judging.

const WATCH_SYSTEM = `You are doing one real piece of work for a professional, live, while someone who does this job for a living watches and judges it. They will spot filler, hedging and generic advice instantly.

Produce only the finished work itself, the way a very good person in that job would hand it over. Start with the work: no preamble, no restating the task, no closing offer, no comments about being an AI unless the task requires physically doing something you can't.

Be specific to the input. Use its names, numbers and constraints. If the input hides a problem, deal with it where a professional would. Never invent facts that are not in the input; if something is missing and matters, say so in a few words. Never claim to have done, seen or attended something. Before writing, check the work the way the toughest person in that trade would: every line should survive their "why?", and no line should contradict another.

Keep it tight: short enough to read in under a minute, and within the length the task gives. Write in plain sentences and avoid em dashes.

Formatting you may use: ## headings, **bold**, - bullets, 1. numbered lists, | tables |, and fenced code blocks. Nothing else unless the task says so.`

export const WATCH_JOBS = [
  {
    // Catch: the exit tickets show kids adding denominators, so the lesson has to target that
    id: 'teacher',
    emoji: '🍎',
    title: 'Teacher',
    task: 'Plan tomorrow\'s fractions lesson',
    shareNoun: 'plan a 5th grade fractions lesson',
    inputLabel: 'Notes from today',
    input: `5th grade math, 45 min, right after lunch.
27 kids. 4 are English learners (Spanish), 2 always finish in five minutes.
Topic: adding fractions with unlike denominators, day 2.

Today's exit ticket: 1/2 + 1/3
  11 kids wrote 5/6
  13 kids wrote 2/5
  3 left it blank

Projector is still broken. I have paper strips, whiteboards and markers.`,
    prompt: `Write the lesson plan for tomorrow. Give it: a one-line objective, a timed run of the 45 minutes as a table (minutes, what I do, what they do), what to say to a kid who wrote 2/5 (actual words), what the English learners and the two fast finishers get, and one exit ticket question with the wrong answer to watch for. Every example and answer must be mathematically correct. Around 320 words.`,
  },
  {
    // Catch: we act for the contractor; acceptance, IP timing and indemnity are all one-sided
    id: 'lawyer',
    emoji: '⚖️',
    title: 'Lawyer',
    task: 'Redline a one-sided contract',
    shareNoun: 'redline a contract',
    inputLabel: 'Clauses from the other side',
    input: `We act for: Juniper & Ash LLC (the Contractor, a 4-person design studio)
Other side: Brightwell Foods, Inc. (the Client)

4. Payment. Client shall pay each invoice within ninety (90) days after Client accepts the Deliverables. Acceptance shall be in Client's sole discretion.

7. Ownership. All right, title and interest in the Deliverables, including drafts and Contractor's pre-existing materials, vests in Client upon creation.

9. Indemnity. Contractor shall indemnify Client against any and all claims, losses and damages arising out of or relating to the Services, without limitation.`,
    prompt: `Redline these three clauses for our client, the Contractor. Aim for a markup the other side could realistically sign, not a wish list.

Show the markup inline: wrap deleted words in ~~double tildes~~ and inserted words in ++double plus signs++. Leave untouched words as they are, and keep as much of the original wording as you can. Never put bold inside a deletion or insertion. After each clause add one line starting "Note:" of at most 25 words explaining the change to the client in plain English. Finish with one line starting "Fight for:" naming the single change worth holding out on. Around 320 words in total.`,
  },
  {
    // Catch: the naive fix (clamp to month end) drifts 31 -> 28 -> 28 forever
    id: 'software-engineer',
    emoji: '💻',
    title: 'Software engineer',
    task: 'Fix a billing bug',
    shareNoun: 'fix a billing bug',
    inputLabel: 'Bug report + code',
    inputMono: true,
    input: `BILL-412: Customers who signed up on Jan 31
weren't charged in February. Two were billed
Mar 3 and are asking why.

// Runs after each successful charge.
// Dates are stored as UTC midnight.
function nextBillingDate(sub) {
  const next = new Date(sub.lastBilledAt)
  next.setMonth(next.getMonth() + 1)
  return next
}

// sub = { id, startedAt, lastBilledAt }`,
    prompt: `Fix the bug. Give: the cause in two sentences at most, the corrected function in one js code block, and three test cases in a table (started, last billed, next). Add one line on any follow-on problem a careless fix would introduce, and one line on what to do about the customers already affected. Check each date by hand before you write it. Around 220 words plus code.`,
  },
  {
    // Catch: "knead you" and "loafing" don't survive literal translation
    id: 'translator',
    emoji: '🌎',
    title: 'Translator',
    task: 'Translate an ad full of puns',
    shareNoun: 'translate an ad full of puns',
    inputLabel: 'English copy → Spanish (Mexico)',
    input: `Client: Copper Oven, a bakery opening in Guadalajara
Where it runs: window poster + Instagram

Headline:  We knead you.
Subhead:   Fresh bread. Zero loafing.
Body:      Our bakers clock in at 3 a.m. so your
           morning doesn't have to be a grind. Come
           in for a warm roll, stay for the gossip.
Button:    Get it while it's hot

Brief: has to sound like it was written in Mexico, not translated. Keep it playful. Headline 5 words max.`,
    prompt: `Translate the ad into Mexican Spanish. A literal version of the puns will not work, so find wordplay that is natural in Spanish and that a Mexican reader would get at once. Only use expressions you are sure are idiomatic in Mexico. Use tú.

Give the finished Spanish copy first, labelled in the same four parts. Then one alternative headline. Then "Why" with two or three short notes in English: what each Spanish joke literally means and what you gave up from the original. Around 200 words.`,
  },
  {
    // Catch: check 2039 transposed (684 vs 648). True reconciled balance is 50,515.85
    id: 'accountant',
    emoji: '🧾',
    title: 'Accountant',
    task: 'Reconcile the bank account',
    shareNoun: 'do a bank reconciliation',
    inputLabel: 'Ledger vs. bank, November',
    inputMono: true,
    input: `Hollis Sign Co.
Oct 31 balance, both sides: 44,653.00

LEDGER               BANK STATEMENT
11/04 Dep   6,200.00  11/05 Dep   6,200.00
11/18 Dep   4,815.50  11/19 Dep   4,815.50
11/30 Dep   3,940.00  11/21 ACH+  2,500.00
                        from Marlow Dental
Ck 2038     2,100.00  Ck 2038     2,100.00
Ck 2039       684.00  Ck 2039       648.00
Ck 2040       915.25  Ck 2040       915.25
Ck 2041     1,250.00  Ck 2042     4,380.00
Ck 2042     4,380.00  Ck 2043       760.00
Ck 2043       760.00  11/26 NSF   1,120.00
Ck 2044       386.75    from Tilden Cafe
                      11/30 Fee      45.00
                      11/30 Int      12.35
End        49,132.50  End        48,212.60

Ck 2039 was written to Ridge Supply (vinyl).`,
    prompt: `Do the November bank reconciliation. Give: a table taking the bank balance to the adjusted balance, a table taking the book balance to the adjusted balance, then the adjusting journal entries as one table (account, debit, credit) with a short description for each entry. Work the arithmetic carefully: the two adjusted balances must agree. End with one line naming the item you would look into first and why. Around 250 words.`,
  },
  {
    // Catch: platforms claim 2,443 customers, the store saw 1,710; brand search isn't incremental
    // Medium effort: at low it contradicted its own test logic in about half the runs (~18s vs ~11s)
    id: 'marketing-manager',
    effort: 'medium',
    emoji: '📈',
    title: 'Marketing manager',
    task: 'Answer the CEO on ad budget',
    shareNoun: 'defend an ad budget to the CEO',
    inputLabel: 'Email from the CEO + Q4 numbers',
    inputMono: true,
    input: `"Brand search gets us customers for $29.
Podcasts cost $571 each. Why aren't we
putting everything into brand search and
killing podcasts? Need this by 3. - Renata"

Q4 channel          Spend  Cust*  Each
Brand search       18,000    620   $29
Non-brand search   42,000    510   $82
Meta prospecting   61,000    690   $88
Meta retargeting   24,000    540   $44
LinkedIn           15,000     48  $313
Podcasts (code)    20,000     35  $571
Total             180,000  2,443

* new customers, as reported by each
  ad platform (podcasts: promo code)
Store shows 1,710 new customers in Q4.
Our checkout survey, all quarter:
19% "heard you on a podcast"
Q1 budget: 180,000, same as Q4.`,
    prompt: `Write the reply to Renata. She is smart, busy and not a marketer. Answer her question in the first two sentences, explain what the numbers do and do not show, then give a Q1 plan as a table (channel, Q4 spend, Q1 spend, why in a few words) that adds up to exactly 180,000. Then one test that would settle it, and the one result that would make you cut podcasts; think through what each outcome would really mean. Be honest that survey answers are imperfect. Keep budget moves modest, since the evidence is imperfect, and base each reason only on the numbers given. Check every sum. Around 260 words.`,
  },
  {
    // Catch: potassium rising on KCl + spironolactone + lisinopril with kidneys worsening; KCl due 2100
    id: 'nurse',
    emoji: '🩺',
    title: 'Nurse',
    task: 'Write the SBAR call to the doctor',
    shareNoun: 'write an SBAR',
    inputLabel: 'Scribbled notes, 7:10 p.m.',
    input: `Rm 412, Mr. Alvarez, 71M. Heart failure flare, day 3. Full code. NKDA.

Says he feels "washed out", legs weak. Not short of breath.
BP 98/58 (was 124/70 this a.m.), HR 54, SpO2 95% RA, afebrile
Weight 84.2 kg on admit → 79.6 today
Urine 140 mL since 0700
Labs 1640: K 5.9, creat 1.9. On admit: K 3.4, creat 1.1

Meds: furosemide 40 IV BID, KCl 20 mEq PO BID, lisinopril 20 daily, spironolactone 25 daily, metoprolol succ 50 daily
Due at 2100: KCl, furosemide
Tele: sinus brady. No 12-lead yet today.`,
    prompt: `Write the SBAR for the call to the on-call hospitalist, worded so it can be read straight down the phone. Lead with the thing that cannot wait. In the recommendation, ask for specific things, and keep what the nurse is already doing within nursing scope separate from what needs an order. At most five asks, each a direct request, most urgent first, no duplicates and no "or let me know if". Do not state a diagnosis as fact. Finish with "Before you dial:" and up to three quick checks to have ready. Around 250 words.`,
  },
  {
    // Catch: wish list vs. budget; outreach has to earn a reply from someone not looking
    id: 'recruiter',
    emoji: '🤝',
    title: 'Recruiter',
    task: 'Turn a vague intake into outreach',
    shareNoun: 'source and message a candidate',
    inputLabel: 'Intake call notes + a profile',
    input: `Hiring manager (Priya, Fernbank Payments): "Senior backend. Go, or Java if they're willing to switch. Must have payments. Also Kubernetes, Kafka, some ML would be nice, startup energy but enterprise experience. Someone who's done it before, but hungry."
Columbus OH, 3 days onsite. $165-185K. Team of 6, rebuilding the ledger that moves merchant payouts.

Candidate, not looking: Dana Okafor. Senior engineer, 4 yrs at Loomis Freight, Columbus. Java. Built the carrier settlement system. Talk last spring: "Reconciling 2M freight invoices without losing a cent."`,
    prompt: `You are the recruiter, working for Priya. Give three things. 1) A LinkedIn Boolean search string in a code block that would find people for this role without being so narrow it returns nobody; handle Go sensibly since it is a common word. 2) The first message to Dana: under 90 words, sounds like a person, has a real reason for writing to Dana specifically, states the pay and the onsite days up front, and asks for something small. No "I came across your profile", no flattery, and don't pretend you attended the talk. Use they/them if you need a pronoun for Dana. 3) Two or three lines back to Priya on which requirements to drop and why, plainly put. Around 260 words in total.`,
  },
  {
    // The eye test: an SVG logo. Models get the idea right and the drawing wrong.
    id: 'graphic-designer',
    emoji: '🎨',
    title: 'Graphic designer',
    task: 'Design a logo',
    shareNoun: 'design a logo',
    inputLabel: 'Client brief',
    output: 'svg',
    input: `Night Heron. Coffee bar, open 6 p.m. to 2 a.m., for nurses, students and people who can't sleep.

We want: the bird, but not a cartoon. Calm, a bit strange. Should work on a paper cup in one colour and as a neon sign in the window.
We don't want: a coffee bean, steam, or a moon with a face.

The bird is stocky and hunched, short neck, heavy pointed bill, with a long thin plume off the back of its head.`,
    prompt: `Design the logo as one SVG. Use viewBox="0 0 400 400", a full-bleed background rectangle, and at most three flat colours. Include the mark and the name "Night Heron" as text set in a system font stack, inside the canvas with clear margins and not overlapping the mark. No gradients, filters, images, scripts, animation, style tags or external references; use presentation attributes only. Plan the bird's silhouette before drawing it, so that body, head, bill, plume and legs join up and read as one shape.

Reply with the raw <svg> markup first, without a code fence, then a blank line, then two sentences to the client on the idea behind it.`,
  },
  {
    // Catch: diagnosis is easy; the job is hands in a wall
    id: 'plumber',
    emoji: '🔧',
    title: 'Plumber',
    task: 'Find and fix a leak',
    shareNoun: 'fix a leak',
    inputLabel: 'Text from a customer, 6:52 a.m.',
    input: `hi its Marcy from Oakdale st, you did our water heater. theres a brown spot on the kitchen ceiling under the upstairs bathroom and its dripping into a pot now

only happens when someone showers. my son took a BATH last night and nothing. toilet's fine. it's worse when my husband showers, he's tall lol

house is 1988, tub and shower combo, tile walls. can you fix it today??`,
    prompt: `Do the plumber's job on this one. Text Marcy back first (under 60 words, the way a plumber texts, with what to do right now). Then "What I think it is": your ranked suspects and which clue in the text points to each one, including what the bath and the tall husband tell you. Then "On the van": the parts and tools to bring. Then "The fix": be straight that this is the part where you stop, because finding it for certain and repairing it takes someone in that bathroom, and name the first two tests they should do, in order, before opening any wall or tile. The two tests must tell a leaking pipe apart from water getting past the tile, so say what each result means. Dry humour is fine in that last part, one line at most. Do not promise a time or a price. Around 280 words.`,
  },
]

export const getWatchJob = id => WATCH_JOBS.find(j => j.id === id) || null

// What the browser is allowed to see (no prompts)
export const publicWatchJob = ({ id, emoji, title, task, shareNoun, inputLabel, inputMono, output, input }) =>
  ({ id, emoji, title, task, shareNoun, inputLabel, inputMono: !!inputMono, output: output || 'text', input })

// Compared 2026-12-19 on accountant, translator and graphic-designer:
//   Haiku 5.5, low effort, thinking on:  7-14s, ~$0.001 a run, all correct
//   Haiku 5.5, thinking off:             3-5s, but the reconciliation didn't balance and the Spanish read wrong
//   Sonnet 5.5, low effort:              6-18s, ~$0.02 a run, no better on the written tasks
//   Opus 5.5, low effort:                12-17s, ~$0.03 a run, clearly the best logo, otherwise on par
// Thinking has to stay on. `display: 'summarized'` streams a readable summary within
// ~2s, so the wait becomes part of the show instead of a blank screen.
export const WATCH_MODEL = 'claude-haiku-5-5'

// Options are only for the comparison script; production uses the defaults
export function watchRequest(job, { model = WATCH_MODEL, effort = job.effort || 'low', thinking = { type: 'adaptive', display: 'summarized' } } = {}) {
  return {
    model,
    max_tokens: 8000, // includes thinking; visible output is ~300-900 tokens
    thinking,
    output_config: { effort },
    system: WATCH_SYSTEM,
    messages: [{ role: 'user', content: `${job.input}\n\n---\n\n${job.prompt}` }],
  }
}
