// A diagnostic session as pure data: the question pool plus the answers given.
// Everything else (posterior, report, evidence) is recomputed from it, so a
// saved or imported session always produces the same report.

import { Belief, editDistance, explainers, itemTable, machineOutput, normOutput, pickNext, MAX_QUESTIONS, MIN_QUESTIONS, STOP_EIG, type Machine } from './diagnose'
import { ITEMS, type Item } from './items'
import { MISCONCEPTIONS, type MisId } from './misconceptions'
import { run } from './interp'

export interface Answer { itemId: string; answer: string; at: number }
export interface Turn {
  item: Item
  answer: string
  correct: boolean
  pythonOut: string // as Python prints it
  exactMachines: Machine[] // minimal wrong machines that print exactly the answer
  eig: number
}
export interface SessionState {
  pool: Item[]
  answers: Answer[]
  belief: Belief
  turns: Turn[]
  current: { item: Item; eig: number } | null
  finished: boolean
}

export function printed(code: string, mind: MisId[] = []): string {
  const r = run(code, { mind })
  const lines = [...r.out]
  if (r.error) lines.push('Error')
  if (r.timedOut) lines.push('(runs forever)')
  return lines.join('\n')
}

export function start(pool: Item[] = ITEMS): SessionState {
  const belief = new Belief()
  const nx = pickNext(belief, new Set(), pool)
  return { pool, answers: [], belief, turns: [], current: nx, finished: !nx }
}

function nextOf(s: { belief: Belief; turns: Turn[]; pool: Item[] }, maxQ: number) {
  const asked = new Set(s.turns.map((t) => t.item.id))
  const nx = pickNext(s.belief, asked, s.pool)
  const finished = !nx || s.turns.length >= maxQ || (s.turns.length >= Math.min(MIN_QUESTIONS, maxQ) && nx.eig < STOP_EIG)
  return { current: finished ? null : nx, finished }
}

export function answer(s: SessionState, text: string, maxQ = MAX_QUESTIONS, at = Date.now()): SessionState {
  if (!s.current) return s
  const item = s.current.item
  const t = itemTable(item)
  const lines = text.split('\n')
  const belief = s.belief.clone()
  belief.update(t, lines)
  const correct = editDistance(normOutput(lines), machineOutput(item.code, [])) === 0
  const all = correct ? [] : explainers(t, lines).filter((e) => e.exact && e.machine.length > 0).map((e) => e.machine)
  const exactMachines = all.filter((m) => !all.some((o) => o.length < m.length && o.every((id) => m.includes(id))))
  const turn: Turn = { item, answer: text, correct, pythonOut: printed(item.code), exactMachines, eig: s.current.eig }
  const turns = [...s.turns, turn]
  const answers = [...s.answers, { itemId: item.id, answer: text, at }]
  const base = { belief, turns, pool: s.pool }
  return { ...base, answers, ...nextOf(base, maxQ) }
}

export function finish(s: SessionState): SessionState {
  return { ...s, current: null, finished: true }
}

// Rebuild a session from stored answers. Unknown items are skipped.
export function replayAnswers(pool: Item[], answers: Answer[], finished = true): SessionState {
  const byId = new Map(pool.map((i) => [i.id, i]))
  let s: SessionState = { ...start(pool), current: null }
  for (const a of answers) {
    const item = byId.get(a.itemId)
    if (!item) continue
    s = answer({ ...s, current: { item, eig: 0 } }, a.answer, 999, a.at)
  }
  if (finished) return finish(s)
  return { ...s, ...nextOf(s, MAX_QUESTIONS) }
}

export interface Summary {
  marginals: Record<MisId, number>
  likely: MisId[]
  possible: MisId[]
  correct: number
  total: number
  unexplained: number
}
export const LIKELY = 0.5
export const POSSIBLE = 0.25
export function summarize(s: SessionState): Summary {
  const m = s.belief.marginals()
  return {
    marginals: m,
    likely: MISCONCEPTIONS.filter((x) => m[x.id] >= LIKELY).map((x) => x.id).sort((a, b) => m[b] - m[a]),
    possible: MISCONCEPTIONS.filter((x) => m[x.id] >= POSSIBLE && m[x.id] < LIKELY).map((x) => x.id),
    correct: s.turns.filter((t) => t.correct).length,
    total: s.turns.length,
    unexplained: s.turns.filter((t) => !t.correct && t.exactMachines.length === 0).length,
  }
}

// An answer counts as evidence for a belief only if every minimal explanation needs it.
export function evidenceFor(s: SessionState, id: MisId): Turn[] {
  return s.turns.filter((t) => t.exactMachines.length > 0 && t.exactMachines.every((m) => m.includes(id)))
}
export function evidenceAgainst(s: SessionState, id: MisId): Turn[] {
  return s.turns.filter((t) => t.correct && machineOutput(t.item.code, [id]).join('\n') !== machineOutput(t.item.code, []).join('\n'))
}
export function exampleFor(id: MisId, pool: Item[] = ITEMS): Item | undefined {
  return pool.find((i) => machineOutput(i.code, [id]).join('\n') !== machineOutput(i.code, []).join('\n')) ?? ITEMS.find((i) => machineOutput(i.code, [id]).join('\n') !== machineOutput(i.code, []).join('\n'))
}
