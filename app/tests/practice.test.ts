import { describe, expect, it } from 'vitest'
import { MIS_IDS } from '../src/engine/misconceptions'
import { ITEMS } from '../src/engine/items'
import { machineOutput } from '../src/engine/diagnose'
import { compareRounds, detectingItems, drillAnswer, drillCurrent, drillStart, followUpBankIds, STREAK_TO_PASS } from '../src/engine/practice'
import { printed } from '../src/engine/session'

describe('targeted questions', () => {
  it('every belief has at least two questions that show it, and each really differs from Python', () => {
    for (const id of MIS_IDS) {
      const items = detectingItems(id)
      expect(items.length, id).toBeGreaterThanOrEqual(2)
      for (const it of items) expect(machineOutput(it.code, [id]).join('\n')).not.toBe(machineOutput(it.code, []).join('\n'))
    }
  })
  it('follow-up pool is the union, in bank order', () => {
    const ids = followUpBankIds(['ALIAS_COPIES', 'RANGE_INCLUSIVE'])
    const want = new Set([...detectingItems('ALIAS_COPIES'), ...detectingItems('RANGE_INCLUSIVE')].map((i) => i.id))
    expect(new Set(ids)).toEqual(want)
    expect(ids).toEqual(ITEMS.filter((i) => want.has(i.id)).map((i) => i.id))
  })
})

describe('drill', () => {
  it('passes after three correct answers in a row', () => {
    const id = MIS_IDS.find((m) => detectingItems(m).length >= 4)!
    let s = drillStart(id)
    expect(s.example).toBe(detectingItems(id)[0])
    for (let k = 0; k < STREAK_TO_PASS; k++) s = drillAnswer(s, printed(drillCurrent(s)!.code))
    expect(s.done).toBe(true)
    expect(s.outcome).toBe('fixed')
  })
  it('a wrong-rule answer resets the streak and is recognised as the rule', () => {
    const id = MIS_IDS.find((m) => detectingItems(m).length >= 5)!
    let s = drillStart(id)
    s = drillAnswer(s, printed(drillCurrent(s)!.code))
    s = drillAnswer(s, printed(drillCurrent(s)!.code, [id]))
    expect(s.streak).toBe(0)
    expect(s.turns[1].ruleMatch).toBe(true)
    expect(s.done).toBe(false)
  })
  it('ends with ran-out when the questions run out', () => {
    const id = [...MIS_IDS].sort((a, b) => detectingItems(a).length - detectingItems(b).length)[0]
    let s = drillStart(id)
    while (!s.done) s = drillAnswer(s, 'no idea')
    expect(s.outcome).toBe('ran-out')
  })
})

describe('compareRounds', () => {
  it('matches names loosely and splits cleared / still / appeared', () => {
    const r = compareRounds(
      [{ name: 'Ava Lee', likely: ['ALIAS_COPIES', 'RANGE_INCLUSIVE'] }, { name: 'Ben', likely: [] }],
      [{ name: ' ava  lee ', likely: ['RANGE_INCLUSIVE', 'RETURN_PRINTS'] }, { name: 'Zed', likely: [] }],
    )
    expect(r.matched).toHaveLength(1)
    expect(r.matched[0].cleared).toEqual(['ALIAS_COPIES'])
    expect(r.matched[0].still).toEqual(['RANGE_INCLUSIVE'])
    expect(r.matched[0].appeared).toEqual(['RETURN_PRINTS'])
    expect(r.unmatched).toEqual(['Zed'])
  })
})

import { makeSampleClass, makeSampleFollowUp } from '../src/ui/sampleClass'
import { poolOf } from '../src/store'
import { replayAnswers, summarize } from '../src/engine/session'

describe('sample follow-up round', () => {
  it('uses only the follow-up pool and can be compared by name with round one', () => {
    const c = makeSampleClass()
    const found = new Set<string>()
    const before = c.students.map((st) => { const l = summarize(replayAnswers(poolOf(c), st.answers)).likely; l.forEach((x) => found.add(x)); return { name: st.name, likely: l } })
    const ids = followUpBankIds([...found] as never)
    const f = makeSampleFollowUp(c, ids)
    expect(f.followOf).toBe(c.id)
    for (const st of f.students) for (const a of st.answers) expect(ids).toContain(a.itemId)
    const after = f.students.map((st) => ({ name: st.name, likely: summarize(replayAnswers(poolOf(f), st.answers)).likely }))
    const cmp = compareRounds(before, after)
    expect(cmp.matched).toHaveLength(24)
    expect(cmp.unmatched).toEqual([])
  })
})
