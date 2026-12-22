// A sample class of simulated students, so a teacher (or a judge) can see a
// populated dashboard before inviting anyone. Same simulator as the evaluation.
import { ITEMS, type Item } from '../engine/items'
import { MIS_IDS, type MisId } from '../engine/misconceptions'
import { answer, printed, start } from '../engine/session'
import { uid, type ClassRoom } from '../store'

const NAMES = ['Ava', 'Ben', 'Chloe', 'Dev', 'Elena', 'Farah', 'Gabe', 'Hana', 'Isaac', 'Jada', 'Kenji', 'Lucia', 'Mateo', 'Nia', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sami', 'Theo', 'Uma', 'Victor', 'Wren', 'Yusuf']

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// a realistic class: a few common beliefs, a long tail
const COMMON: MisId[] = ['ALIAS_COPIES', 'RANGE_INCLUSIVE', 'RETURN_PRINTS', 'ARG_COPIES_LIST', 'INT_DIVISION']

// Which beliefs each simulated student holds (deterministic per seed).
export function sampleMinds(seed = 11): MisId[][] {
  const r = rng(seed)
  return NAMES.map(() => {
    const mind: MisId[] = []
    if (r() < 0.75) mind.push(r() < 0.7 ? COMMON[Math.floor(r() * COMMON.length)] : MIS_IDS[Math.floor(r() * MIS_IDS.length)])
    if (r() < 0.35) {
      const extra = MIS_IDS[Math.floor(r() * MIS_IDS.length)]
      if (!mind.includes(extra)) mind.push(extra)
    }
    return mind
  })
}

function simulate(minds: MisId[][], pool: Item[], maxQ: number, seed: number, t0: number) {
  const r = rng(seed)
  return NAMES.map((name, i) => {
    let s = start(pool)
    let at = t0 + i * 60000
    while (!s.finished && s.current) {
      const applied = minds[i].filter(() => r() < 0.8)
      let a = printed(s.current.item.code, applied)
      if (r() < 0.06) a = a.replace(/\d/, (d) => String((Number(d) + 1) % 10))
      at += 20000 + Math.floor(r() * 40000)
      s = answer(s, a, maxQ, at)
    }
    return { id: uid('st'), name, submittedAt: at, answers: s.answers, via: 'device' as const }
  })
}

export function makeSampleClass(seed = 11, maxQ = 12): ClassRoom {
  const t0 = Date.now() - 10 * 86400000
  return { id: uid('c'), name: 'Sample: Period 3 Intro to CS', createdAt: t0, bankIds: ITEMS.map((i) => i.id), custom: [], maxQuestions: maxQ, students: simulate(sampleMinds(seed), ITEMS, maxQ, seed + 1, t0) }
}

// A simulated follow-up round for a sample class. ASSUMPTION, shown in the UI: after reteaching,
// each simulated student drops each held rule with probability FIX_P. Nothing here is a measured effect.
export const FIX_P = 0.6
export function makeSampleFollowUp(parent: ClassRoom, bankIds: string[], seed = 11): ClassRoom {
  const r = rng(seed + 7)
  const minds = sampleMinds(seed).map((m) => m.filter(() => r() >= FIX_P))
  const pool = ITEMS.filter((i) => bankIds.includes(i.id))
  const maxQ = Math.min(8, pool.length)
  const t0 = Date.now() - 2 * 86400000
  return { id: uid('c'), name: `${parent.name} · follow-up`, createdAt: t0, bankIds, custom: [], maxQuestions: maxQ, students: simulate(minds, pool, maxQ, seed + 3, t0), followOf: parent.id }
}
