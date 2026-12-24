// What the marking desk shows, worked out from the engine's own results: which slip goes on which
// stack, what to teach first, who can sit with whom, and what the teacher's next job is.
// Nothing here re-derives a diagnosis. It only sorts what session.ts already decided.
import { evidenceAgainst, evidenceFor, replayAnswers, summarize, type SessionState, type Summary, type Turn } from '../engine/session'
import { MISCONCEPTIONS, type MisId } from '../engine/misconceptions'
import { detectingItems } from '../engine/practice'
import type { Item } from '../engine/items'
import { poolOf, type ClassRoom, type StudentResult } from '../store'

export interface Analysed { st: StudentResult; state: SessionState; sum: Summary }
export function analyse(c: ClassRoom): Analysed[] {
  const pool = poolOf(c)
  return c.students.map((st) => {
    const state = replayAnswers(pool, st.answers)
    return { st, state, sum: summarize(state) }
  })
}

export interface Slip { studentId: string; name: string; turn: Turn }
export interface Stack { id: MisId; students: Analysed[]; slips: Slip[] }
export interface SortedPile {
  total: number // every answer handed in
  right: Slip[] // printed what Python prints
  stacks: Stack[] // one per rule at least one student is likely to hold, most students first
  loose: Slip[] // wrong, but not evidence for a rule the engine is at least 50% sure of
}

export function sortPile(rows: Analysed[]): SortedPile {
  const right: Slip[] = [], loose: Slip[] = []
  const by = new Map<MisId, Stack>()
  let total = 0
  for (const r of rows) {
    const ev = r.sum.likely.map((id) => [id, new Set(evidenceFor(r.state, id))] as const)
    for (const [id] of ev) {
      if (!by.has(id)) by.set(id, { id, students: [], slips: [] })
      by.get(id)!.students.push(r)
    }
    for (const turn of r.state.turns) {
      total++
      const slip = { studentId: r.st.id, name: r.st.name, turn }
      if (turn.correct) { right.push(slip); continue }
      const hit = ev.find(([, set]) => set.has(turn))
      if (hit) by.get(hit[0])!.slips.push(slip)
      else loose.push(slip)
    }
  }
  const order = MISCONCEPTIONS.map((m) => m.id)
  const stacks = [...by.values()].sort((a, b) => b.students.length - a.students.length || b.slips.length - a.slips.length || order.indexOf(a.id) - order.indexOf(b.id))
  return { total, right, stacks, loose }
}

// ---------- tomorrow's lesson ----------
export interface Plan { rule: MisId; minutes: number; date: string; time: string; notes: string; taughtAt?: number }
// Extra fields the desk keeps on a class. store.ts spreads unknown fields through, so backups carry them.
export type DeskClass = ClassRoom & { plan?: Plan; sheet?: string[] }

export const LESSON_MINUTES = [10, 15, 20, 30]
export interface Step { key: 'predict' | 'run' | 'pairs' | 'exit'; name: string; from: number; minutes: number }
// Our suggested split of the time. It is a suggestion, and the page says so.
export function lessonSteps(minutes: number): Step[] {
  const run = Math.round(minutes * 0.35), pairs = Math.floor(minutes * 0.25), exit = Math.round(minutes * 0.2)
  const parts: [Step['key'], string, number][] = [['predict', 'Predict', minutes - run - pairs - exit], ['run', 'Run both', run], ['pairs', 'Talk in pairs', pairs], ['exit', 'Exit slip', exit]]
  let from = 0
  return parts.map(([key, name, m]) => { const s = { key, name, from, minutes: m }; from += m; return s })
}

export interface LessonItems { example: Item; pairs?: Item; exit?: Item }
export function lessonItems(id: MisId, pool: Item[]): LessonItems | null {
  let items = detectingItems(id, pool)
  if (!items.length) items = detectingItems(id)
  return items.length ? { example: items[0], pairs: items[2] ? items[1] : undefined, exit: items[2] ?? items[1] } : null
}

// Seat each student who holds the rule next to one who does not, preferring partners whose own answers
// already got a question right that this rule gets wrong.
export interface Pair { holder: string; partner: string | null; shown: number }
export function seatPairs(rows: Analysed[], id: MisId): Pair[] {
  const free = rows.filter((r) => !r.sum.likely.includes(id))
    .map((r) => ({ name: r.st.name, shown: evidenceAgainst(r.state, id).length, rules: r.sum.likely.length }))
    .sort((a, b) => b.shown - a.shown || a.rules - b.rules || a.name.localeCompare(b.name))
  return rows.filter((r) => r.sum.likely.includes(id)).map((r) => {
    const p = free.shift()
    return { holder: r.st.name, partner: p?.name ?? null, shown: p?.shown ?? 0 }
  })
}

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function nextSchoolDay(from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return isoDay(d)
}
export function longDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return 'No date yet'
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function lessonIcs(o: { uid: string; title: string; body: string; date: string; time: string; minutes: number; now?: Date }): string {
  const day = o.date.replace(/-/g, '')
  const [h, m] = o.time.split(':').map(Number)
  const end = new Date(2000, 0, 1, h, m + o.minutes)
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
  const fold = (s: string) => { const out = [s.slice(0, 70)]; for (let i = 70; i < s.length; i += 69) out.push(' ' + s.slice(i, i + 69)); return out.join('\r\n') }
  const now = (o.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Misinterpreter//Lesson//EN', 'BEGIN:VEVENT', `UID:${o.uid}@misinterpreter`, `DTSTAMP:${now}`,
    `DTSTART:${day}T${pad(h)}${pad(m)}00`, `DTEND:${day}T${pad(end.getHours())}${pad(end.getMinutes())}00`, `SUMMARY:${esc(o.title)}`, `DESCRIPTION:${esc(o.body)}`, 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n')
}

// ---------- what to do next ----------
export interface Next { title: string; detail: string; label: string; path: string }
export function nextJob(c: DeskClass, classes: ClassRoom[], stacks: Stack[]): Next {
  const at = `/class/${c.id}`
  if (!c.students.length) return { title: 'Collect the work', detail: 'Nothing has been handed in yet. Send the link, or print a worksheet and type the answers in.', label: 'Collect work', path: `${at}/collect` }
  if (c.followOf) return { title: 'See what changed', detail: 'The second check is in. See which wrong rules went away and which are still there.', label: 'See what changed', path: `${at}/check` }
  if (!stacks.length) return { title: 'Nothing to reteach', detail: 'No wrong rule reached 50% for any student. Look through the mark book, or set harder questions.', label: 'Open the mark book', path: `${at}/marks` }
  if (!c.plan) return { title: 'Plan tomorrow', detail: 'Start with the stack that has the most students in it.', label: 'Plan tomorrow', path: `${at}/tomorrow` }
  if (!c.plan.taughtAt) return { title: 'Teach it', detail: `The lesson is planned for ${longDay(c.plan.date)}. Print it, then tick it off when it is done.`, label: 'Open the lesson', path: `${at}/tomorrow` }
  const f = classes.find((x) => x.followOf === c.id)
  if (!f) return { title: 'Check again', detail: 'You have taught it. A short second check shows whether the rule is gone.', label: 'Check again', path: `${at}/check` }
  if (!f.students.length) return { title: 'Collect the second check', detail: 'The second check is ready. It is waiting for the same students.', label: 'Collect it', path: `/class/${f.id}/collect` }
  return { title: 'See what changed', detail: 'The second check is in.', label: 'See what changed', path: `/class/${f.id}/check` }
}
