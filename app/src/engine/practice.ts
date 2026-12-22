// After a diagnosis: targeted questions for one belief, a short drill to work on it,
// and the comparison between a class's first round and a follow-up round.

import { ITEMS, type Item } from './items'
import { machineOutput, normOutput } from './diagnose'
import type { MisId } from './misconceptions'
import { printed } from './session'

const key = (lines: string[]) => lines.join('\n')

// Questions on which a student holding only this belief prints something different from Python,
// shortest program first. These are the questions that can show the belief (or show it has gone).
export function detectingItems(id: MisId, pool: Item[] = ITEMS): Item[] {
  return pool
    .filter((it) => key(machineOutput(it.code, [id])) !== key(machineOutput(it.code, [])))
    .sort((a, b) => a.code.split('\n').length - b.code.split('\n').length || a.code.length - b.code.length)
}

// Union of the detecting questions for several beliefs, as bank ids (for a follow-up class).
export function followUpBankIds(ids: MisId[], pool: Item[] = ITEMS): string[] {
  const set = new Set<string>()
  ids.forEach((id) => detectingItems(id, pool).forEach((it) => set.add(it.id)))
  return pool.filter((it) => set.has(it.id)).map((it) => it.id)
}

// ---------- the drill ----------
export const STREAK_TO_PASS = 3
export interface DrillTurn { item: Item; answer: string; correct: boolean; ruleMatch: boolean; python: string; rule: string }
export interface DrillState { id: MisId; example: Item; queue: Item[]; turns: DrillTurn[]; streak: number; done: boolean; outcome: 'fixed' | 'ran-out' | null }

export function drillStart(id: MisId, pool: Item[] = ITEMS): DrillState {
  const all = detectingItems(id, pool)
  const [example, ...queue] = all
  return { id, example, queue, turns: [], streak: 0, done: queue.length === 0, outcome: queue.length === 0 ? 'ran-out' : null }
}
export function drillCurrent(s: DrillState): Item | undefined {
  return s.done ? undefined : s.queue[s.turns.length]
}
export function drillAnswer(s: DrillState, text: string): DrillState {
  const item = drillCurrent(s)
  if (!item) return s
  const ans = key(normOutput(text.split('\n')))
  const python = printed(item.code)
  const rule = printed(item.code, [s.id])
  const correct = ans === key(machineOutput(item.code, []))
  const ruleMatch = !correct && ans === key(machineOutput(item.code, [s.id]))
  const turns = [...s.turns, { item, answer: text, correct, ruleMatch, python, rule }]
  const streak = correct ? s.streak + 1 : 0
  const fixed = streak >= STREAK_TO_PASS
  const ranOut = turns.length >= s.queue.length
  return { ...s, turns, streak, done: fixed || ranOut, outcome: fixed ? 'fixed' : ranOut ? 'ran-out' : null }
}

// ---------- first round vs follow-up ----------
export interface RoundChange { name: string; before: MisId[]; after: MisId[]; cleared: MisId[]; still: MisId[]; appeared: MisId[] }
const norm = (n: string) => n.trim().toLowerCase().replace(/\s+/g, ' ')

// Students are matched by name (there are no accounts). Unmatched names in the follow-up are returned with before = [].
export function compareRounds(before: { name: string; likely: MisId[] }[], after: { name: string; likely: MisId[] }[]): { matched: RoundChange[]; unmatched: string[] } {
  const first = new Map(before.map((r) => [norm(r.name), r.likely]))
  const matched: RoundChange[] = []
  const unmatched: string[] = []
  for (const r of after) {
    const b = first.get(norm(r.name))
    if (!b) { unmatched.push(r.name); continue }
    matched.push({
      name: r.name, before: b, after: r.likely,
      cleared: b.filter((id) => !r.likely.includes(id)),
      still: b.filter((id) => r.likely.includes(id)),
      appeared: r.likely.filter((id) => !b.includes(id)),
    })
  }
  return { matched, unmatched }
}
