// Simulated-student evaluation. Writes src/data/eval.json for the app's "Evidence" page.
// The simulator is deliberately NOT the inference model: students apply beliefs less
// consistently (0.75 vs 0.85 assumed), slip more (12% vs 10%), and 10% hold three
// misconceptions, which the diagnoser's hypothesis space (<= 2) cannot represent.
import { it } from 'vitest'
import { writeFileSync, mkdirSync } from 'node:fs'
import { Belief, itemTable, pickNext, machineOutput, MAX_QUESTIONS, MACHINE_INDEX } from '../src/engine/diagnose'
import { ITEMS } from '../src/engine/items'
import { MIS_IDS, type MisId } from '../src/engine/misconceptions'

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const SIM_APPLY = 0.75
const SIM_SLIP = 0.12
const N = Number(process.env.EVAL_N ?? 600)
const THRESH = 0.5
const POSSIBLE = 0.25
const K = 20

const outCache = new Map<string, string[]>()
function out(itemId: string, code: string, m: MisId[]) {
  const k = itemId + '|' + [...m].sort().join('+')
  let o = outCache.get(k)
  if (!o) { o = machineOutput(code, [...m].sort((a, b) => MIS_IDS.indexOf(a) - MIS_IDS.indexOf(b))); outCache.set(k, o) }
  return o
}

function makeStudent(r: () => number): MisId[] {
  const u = r()
  const n = u < 0.2 ? 0 : u < 0.55 ? 1 : u < 0.9 ? 2 : 3
  const pool = [...MIS_IDS]
  const s: MisId[] = []
  for (let i = 0; i < n; i++) s.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
  return s
}
function answer(r: () => number, itemId: string, code: string, S: MisId[]): string[] {
  const T = S.filter(() => r() < SIM_APPLY)
  let o = [...out(itemId, code, T)]
  if (r() < SIM_SLIP) {
    // slip: change a digit in one line, or drop a line
    if (o.length && r() < 0.7) {
      const li = Math.floor(r() * o.length)
      o[li] = o[li].replace(/\d/, (d) => String((Number(d) + 1) % 10)) + (/\d/.test(o[li]) ? '' : '?')
    } else if (o.length > 1) o.splice(Math.floor(r() * o.length), 1)
    else o = ['?']
  }
  return o
}

type Curve = { k: number; exact: number; precision: number; recall: number; f1: number; possiblePrecision: number; possibleRecall: number }[]
function runPolicy(policy: 'adaptive' | 'random', seed: number) {
  const r = rng(seed)
  const perK = Array.from({ length: K }, () => ({ exact: 0, tp: 0, fp: 0, fn: 0, ptp: 0, pfp: 0, pfn: 0 }))
  const perMis: Record<string, { tp: number; fp: number; fn: number }> = Object.fromEntries(MIS_IDS.map((m) => [m, { tp: 0, fp: 0, fn: 0 }]))
  const confusion: Record<string, Record<string, number>> = {}
  for (let n = 0; n < N; n++) {
    const S = makeStudent(r)
    const b = new Belief()
    const asked = new Set<string>()
    const order = [...ITEMS].sort(() => r() - 0.5)
    for (let k = 0; k < K; k++) {
      const item = policy === 'adaptive' ? pickNext(b, asked)!.item : order[k]
      asked.add(item.id)
      b.update(itemTable(item), answer(r, item.id, item.code, S))
      const m = b.marginals()
      const pred = MIS_IDS.filter((id) => m[id] >= THRESH)
      const truth = new Set(S)
      const st = perK[k]
      if (pred.length === S.length && pred.every((p) => truth.has(p))) st.exact++
      for (const p of pred) truth.has(p) ? st.tp++ : st.fp++
      for (const t of S) if (!pred.includes(t)) st.fn++
      const poss = MIS_IDS.filter((id) => m[id] >= POSSIBLE)
      for (const p of poss) truth.has(p) ? st.ptp++ : st.pfp++
      for (const t of S) if (!poss.includes(t)) st.pfn++
      if (k === MAX_QUESTIONS - 1) {
        for (const id of MIS_IDS) {
          const inT = truth.has(id), inP = pred.includes(id)
          if (inT && inP) perMis[id].tp++
          else if (inP) perMis[id].fp++
          else if (inT) perMis[id].fn++
          if (inT && !inP) {
            const wrong = pred.filter((p) => !truth.has(p))
            confusion[id] ??= {}
            for (const w of wrong.length ? wrong : ['(missed)']) confusion[id][w] = (confusion[id][w] ?? 0) + 1
          }
        }
      }
    }
  }
  const curve: Curve = perK.map((s, k) => {
    const precision = s.tp / Math.max(1, s.tp + s.fp)
    const recall = s.tp / Math.max(1, s.tp + s.fn)
    return {
      k: k + 1, exact: s.exact / N, precision, recall, f1: (2 * precision * recall) / Math.max(1e-9, precision + recall),
      possiblePrecision: s.ptp / Math.max(1, s.ptp + s.pfp), possibleRecall: s.ptp / Math.max(1, s.ptp + s.pfn),
    }
  })
  return { curve, perMis, confusion }
}

it('simulated students', () => {
  void MACHINE_INDEX
  const t0 = Date.now()
  const adaptive = runPolicy('adaptive', 7)
  const random = runPolicy('random', 7)
  // false-alarm rate on students with no misconceptions, perfect answers
  const clean = new Belief()
  const asked = new Set<string>()
  let falseAlarm = 0
  for (let k = 0; k < MAX_QUESTIONS; k++) {
    const it = pickNext(clean, asked)!.item
    asked.add(it.id)
    clean.update(itemTable(it), out(it.id, it.code, []))
  }
  falseAlarm = Object.values(clean.marginals()).filter((p) => p >= THRESH).length
  const res = {
    n: N, maxQuestions: MAX_QUESTIONS, possibleThreshold: POSSIBLE, simApply: SIM_APPLY, simSlip: SIM_SLIP, threshold: THRESH, items: ITEMS.length, machines: MACHINE_INDEX.size,
    adaptive: adaptive.curve, random: random.curve, perMisconception: adaptive.perMis, confusion: adaptive.confusion,
    cleanStudentFalseAlarms: falseAlarm, seconds: (Date.now() - t0) / 1000,
  }
  mkdirSync('src/data', { recursive: true })
  writeFileSync('src/data/eval.json', JSON.stringify(res, null, 1))
  console.log(JSON.stringify({ adaptive: adaptive.curve.map((c) => [c.k, c.exact.toFixed(2), c.f1.toFixed(2)]), random: random.curve.map((c) => [c.k, c.exact.toFixed(2), c.f1.toFixed(2)]), secs: res.seconds }))
}, 600000)
