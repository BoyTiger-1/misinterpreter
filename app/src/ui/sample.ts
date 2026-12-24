// The sample class with its answers already worked out, so the first screen does not have to simulate it.
// tests/desk.test.ts checks that these are the same answers sampleClass.ts produces.
import SAMPLE from '../data/sample.json'
import { ITEMS } from '../engine/items'
import { setData, uid, type ClassRoom } from '../store'
import type { DeskClass } from '../desk/pile'

export function sampleClass(id = 'sample'): ClassRoom {
  const t0 = Date.now() - 86400000
  return {
    id, name: 'Sample: Period 3 Intro to CS', createdAt: t0, bankIds: ITEMS.map((i) => i.id), custom: [], maxQuestions: 12,
    students: (SAMPLE as { n: string; a: [string, string][] }[]).map((s, i) => ({ id: `${id}-${i}`, name: s.n, submittedAt: t0 + i * 60000, via: 'device', answers: s.a.map(([itemId, answer], k) => ({ itemId, answer, at: t0 + i * 60000 + k * 30000 })) })),
  }
}
export function keepSample(plan?: DeskClass['plan']): string {
  const id = uid('c')
  setData((d) => ({ ...d, classes: [{ ...sampleClass(id), ...(plan ? { plan } : {}) } as ClassRoom, ...d.classes] }))
  return id
}
