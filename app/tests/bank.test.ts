import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { run } from '../src/engine/interp'
import { ITEMS } from '../src/engine/items'
import { MIS_IDS } from '../src/engine/misconceptions'

function cpython(code: string): string[] {
  const out = execFileSync('python3', ['-I', '-c', code], { encoding: 'utf8' })
  return out.replace(/\n$/, '').split('\n')
}

describe('correct machine matches CPython on every item', () => {
  for (const item of ITEMS) {
    it(item.id, () => {
      const r = run(item.code)
      expect(r.error).toBeNull()
      expect(r.out).toEqual(cpython(item.code))
    })
  }
})

describe('every misconception is detectable by the bank', () => {
  for (const m of MIS_IDS) {
    it(m, () => {
      const hits = ITEMS.filter((i) => run(i.code, { mind: [m] }).out.join('\n') !== run(i.code).out.join('\n'))
      expect(hits.length).toBeGreaterThanOrEqual(2)
    })
  }
})
