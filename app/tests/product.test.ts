import { describe, it, expect } from 'vitest'
import { makeSampleClass } from '../src/ui/sampleClass'
import { replayAnswers, start, answer, printed, summarize } from '../src/engine/session'
import { ITEMS } from '../src/engine/items'
import { poolOf } from '../src/store'

describe('product data paths', () => {
  it('builds a sample class quickly', () => {
    const t0 = Date.now()
    const c = makeSampleClass()
    const ms = Date.now() - t0
    expect(c.students.length).toBe(24)
    expect(ms).toBeLessThan(20000)
    console.log('sample class ms', ms)
  })
  it('replaying stored answers reproduces the live session', () => {
    let s = start(ITEMS)
    while (!s.finished && s.current) s = answer(s, printed(s.current.item.code, ['ALIAS_COPIES']))
    const r = replayAnswers(ITEMS, s.answers)
    expect(summarize(r).likely).toEqual(summarize(s).likely)
    expect(summarize(r).likely).toContain('ALIAS_COPIES')
  })
  it('custom questions join the pool', () => {
    const pool = poolOf({ bankIds: ['v1'], custom: [{ id: 'q-x', title: 'x', code: 'print(7 / 2)' }] })
    expect(pool.map((i) => i.id)).toEqual(['v1', 'q-x'])
  })
})
