import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { machineOutput } from '../src/engine/diagnose'
import { ITEMS } from '../src/engine/items'
import { MIS_IDS } from '../src/engine/misconceptions'
it('cov', () => {
  const lines: string[] = []
  for (const i of ITEMS) {
    const base = machineOutput(i.code, []).join('|')
    const hits = MIS_IDS.filter((m) => machineOutput(i.code, [m]).join('|') !== base)
    lines.push(`${i.id}: ${hits.join(' ')}`)
  }
  const per = MIS_IDS.map((m) => `${m}: ${ITEMS.filter((i) => machineOutput(i.code, [m]).join('|') !== machineOutput(i.code, []).join('|')).map((i) => i.id).join(' ')}`)
  writeFileSync('eval/coverage.txt', lines.join('\n') + '\n\n' + per.join('\n'))
})
