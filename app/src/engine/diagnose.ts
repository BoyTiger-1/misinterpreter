// Bayesian diagnosis over sets of misconceptions.
//
// Hypothesis S = a set of at most two misconceptions the student holds.
// A student with S applies each belief on a given question with probability
// APPLY, so on any question they behave like some machine T ⊆ S.
// Each machine's output is computed by actually running the program (interp.ts).
// The likelihood of the student's written answer compares it line by line
// to the machine's output, which leaves room for slips.

import { run } from './interp'
import { ITEMS, type Item } from './items'
import { MIS_IDS, type MisId } from './misconceptions'

export const PRIOR_P = 0.12
export const APPLY = 0.85
export const SLIP = 0.1
const NEAR = 0.3

export type Machine = MisId[] // sorted subset, size 0..2

export const MACHINES: Machine[] = (() => {
  const out: Machine[] = [[]]
  for (let i = 0; i < MIS_IDS.length; i++) {
    out.push([MIS_IDS[i]])
    for (let j = i + 1; j < MIS_IDS.length; j++) out.push([MIS_IDS[i], MIS_IDS[j]])
  }
  return out
})()
const key = (m: Machine) => m.join('+')
export const MACHINE_INDEX = new Map(MACHINES.map((m, i) => [key(m), i]))

// For each hypothesis S, the machines T ⊆ S it can behave like, with weights.
const SUBMIX: { idx: number; w: number }[][] = MACHINES.map((S) => {
  const subsets: Machine[] = S.length === 0 ? [[]] : S.length === 1 ? [[], S] : [[], [S[0]], [S[1]], S]
  return subsets.map((T) => ({ idx: MACHINE_INDEX.get(key(T))!, w: APPLY ** T.length * (1 - APPLY) ** (S.length - T.length) }))
})

const PRIOR: number[] = (() => {
  const raw = MACHINES.map((S) => PRIOR_P ** S.length * (1 - PRIOR_P) ** (MIS_IDS.length - S.length))
  const z = raw.reduce((a, b) => a + b, 0)
  return raw.map((x) => x / z)
})()

// ---------- answer normalisation ----------
export function normLine(s: string): string {
  let x = s.trim().replace(/\s+/g, ' ')
  if (/error|exception|crash|traceback/i.test(x)) return 'ERROR'
  if (/infinite|forever|never (ends|stops)/i.test(x)) return 'FOREVER'
  x = x.replace(/"/g, "'").replace(/\s*([,[\]()])\s*/g, '$1').replace(/,/g, ', ')
  x = x.replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnone\b/g, 'None')
  return x
}
export function normOutput(lines: string[]): string[] {
  return lines.map(normLine).filter((l) => l !== '')
}
export function machineOutput(code: string, m: Machine): string[] {
  const r = run(code, { mind: m, maxSteps: 2000 })
  const lines = normOutput(r.out)
  if (r.error) lines.push('ERROR')
  if (r.timedOut) return [...lines.slice(0, 20), 'FOREVER']
  return lines
}

function lcs(a: string[], b: string[]): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
  return dp[a.length][b.length]
}
export function editDistance(a: string[], b: string[]): number {
  const m = lcs(a, b)
  // a changed line counts as one edit, not two
  return Math.max(a.length, b.length) - m
}
export function answerLikelihood(answer: string[], out: string[]): number {
  const d = editDistance(answer, out)
  return d === 0 ? 1 - SLIP : SLIP * NEAR ** (d - 1) * 0.5
}

// ---------- per-item table of machine outputs ----------
export interface ItemTable {
  item: Item
  outs: string[][] // distinct outputs
  outOf: number[] // machine index -> distinct output index
}
const tableCache = new Map<string, ItemTable>()
export function itemTable(item: Item): ItemTable {
  const hit = tableCache.get(item.id + '\u0000' + item.code)
  if (hit) return hit
  const seen = new Map<string, number>()
  const outs: string[][] = []
  const outOf = MACHINES.map((m) => {
    const o = machineOutput(item.code, m)
    const k = o.join('\n')
    let i = seen.get(k)
    if (i === undefined) { i = outs.length; outs.push(o); seen.set(k, i) }
    return i
  })
  const t = { item, outs, outOf }
  tableCache.set(item.id + '\u0000' + item.code, t)
  return t
}

// ---------- posterior ----------
export interface Observation { itemId: string; answer: string[] }

export class Belief {
  logp: number[]
  constructor(logp?: number[]) { this.logp = logp ? [...logp] : PRIOR.map(Math.log) }
  clone(): Belief { return new Belief(this.logp) }

  probs(): number[] {
    const mx = Math.max(...this.logp)
    const e = this.logp.map((x) => Math.exp(x - mx))
    const z = e.reduce((a, b) => a + b, 0)
    return e.map((x) => x / z)
  }

  // likelihood of each distinct output index for each hypothesis, folded in
  update(t: ItemTable, answer: string[]) {
    const ans = normOutput(answer)
    const lOut = t.outs.map((o) => answerLikelihood(ans, o))
    for (let s = 0; s < MACHINES.length; s++) {
      let l = 0
      for (const { idx, w } of SUBMIX[s]) l += w * lOut[t.outOf[idx]]
      this.logp[s] += Math.log(l)
    }
  }

  marginals(): Record<MisId, number> {
    const p = this.probs()
    const m = Object.fromEntries(MIS_IDS.map((id) => [id, 0])) as Record<MisId, number>
    MACHINES.forEach((S, i) => S.forEach((id) => (m[id] += p[i])))
    return m
  }
  pNone(): number { return this.probs()[0] }

  // Expected information gain (bits) about S from asking item t, ignoring slips.
  eig(t: ItemTable): number {
    const p = this.probs()
    const pred = new Array(t.outs.length).fill(0)
    let condH = 0
    for (let s = 0; s < MACHINES.length; s++) {
      if (p[s] < 1e-9) continue
      const local = new Map<number, number>()
      for (const { idx, w } of SUBMIX[s]) {
        const o = t.outOf[idx]
        local.set(o, (local.get(o) ?? 0) + w)
      }
      let h = 0
      for (const [o, w] of local) {
        pred[o] += p[s] * w
        if (w > 0) h -= w * Math.log2(w)
      }
      condH += p[s] * h
    }
    let H = 0
    for (const q of pred) if (q > 0) H -= q * Math.log2(q)
    return H - condH
  }
}

export function pickNext(belief: Belief, asked: Set<string>, items: Item[] = ITEMS): { item: Item; eig: number } | null {
  let best: { item: Item; eig: number } | null = null
  for (const it of items) {
    if (asked.has(it.id)) continue
    const g = belief.eig(itemTable(it))
    if (!best || g > best.eig + 1e-9) best = { item: it, eig: g }
  }
  return best
}

// Which hypotheses (single beliefs or pairs) reproduce this exact answer?
export function explainers(t: ItemTable, answer: string[]): { machine: Machine; exact: boolean; distance: number }[] {
  const ans = normOutput(answer)
  const res: { machine: Machine; exact: boolean; distance: number }[] = []
  t.outs.forEach((o, oi) => {
    const d = editDistance(ans, o)
    MACHINES.forEach((m, mi) => {
      if (t.outOf[mi] === oi) res.push({ machine: m, exact: d === 0, distance: d })
    })
  })
  return res.sort((a, b) => a.distance - b.distance || a.machine.length - b.machine.length)
}

export const MAX_QUESTIONS = 15
export const MIN_QUESTIONS = 5
export const STOP_EIG = 0.04
