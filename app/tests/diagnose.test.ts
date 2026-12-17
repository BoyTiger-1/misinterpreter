import { describe, it, expect } from 'vitest'
import { Belief, itemTable, pickNext, MAX_QUESTIONS, MIN_QUESTIONS, STOP_EIG, normLine } from '../src/engine/diagnose'
import { MIS_IDS } from '../src/engine/misconceptions'
import { PERSONAS, personaAnswer } from '../src/ui/personas'

describe('sample students are diagnosed correctly', () => {
  for (const p of PERSONAS) {
    it(p.name, () => {
      const b = new Belief()
      const asked = new Set<string>()
      for (let k = 0; k < MAX_QUESTIONS; k++) {
        const nx = pickNext(b, asked)
        if (!nx || (k >= MIN_QUESTIONS && nx.eig < STOP_EIG)) break
        asked.add(nx.item.id)
        b.update(itemTable(nx.item), personaAnswer(nx.item.code, p.mind).split('\n'))
      }
      const m = b.marginals()
      expect(MIS_IDS.filter((id) => m[id] >= 0.5).sort()).toEqual([...p.mind].sort())
    })
  }
})

describe('answer normalisation', () => {
  it('ignores spacing and quote style', () => {
    expect(normLine(' [ "a",\'b\' ] ')).toBe(normLine("['a', 'b']"))
  })
  it('maps error words', () => {
    expect(normLine('it crashes with an error')).toBe('ERROR')
  })
})
