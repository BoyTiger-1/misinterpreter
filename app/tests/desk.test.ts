import { describe, expect, it } from 'vitest'
import { analyse, lessonIcs, lessonItems, lessonSteps, LESSON_MINUTES, nextJob, nextSchoolDay, seatPairs, sortPile, type DeskClass } from '../src/desk/pile'
import { parseTable, rowsFromPaste, rulesShownBy, toLines, typedAnswers, worksheetItems } from '../src/desk/paper'
import { makeSampleClass } from '../src/ui/sampleClass'
import SAMPLE from '../src/data/sample.json'
import { ITEMS } from '../src/engine/items'
import { MIS_IDS } from '../src/engine/misconceptions'
import { printed, replayAnswers, summarize } from '../src/engine/session'

const c = makeSampleClass() as DeskClass
const rows = analyse(c)
const pile = sortPile(rows)

describe('sorting the pile', () => {
  it('puts every answer in exactly one place', () => {
    const all = [...pile.right, ...pile.loose, ...pile.stacks.flatMap((s) => s.slips)]
    expect(all.length).toBe(pile.total)
    expect(new Set(all.map((s) => s.turn)).size).toBe(pile.total)
    expect(pile.total).toBe(c.students.reduce((n, s) => n + s.answers.length, 0))
  })
  it('a stack holds exactly the students the engine flagged, most students first', () => {
    for (const s of pile.stacks) expect(s.students.map((r) => r.st.id)).toEqual(rows.filter((r) => r.sum.likely.includes(s.id)).map((r) => r.st.id))
    const n = pile.stacks.map((s) => s.students.length)
    expect(n).toEqual([...n].sort((a, b) => b - a))
  })
  it('the stored sample is the same class the simulator makes', () => {
    expect(SAMPLE.map((s) => [s.n, ...s.a.flat()])).toEqual(c.students.map((s) => [s.name, ...s.answers.flatMap((a) => [a.itemId, a.answer])]))
  })
})

describe('tomorrow', () => {
  it('steps fill the lesson exactly', () => {
    for (const m of LESSON_MINUTES) {
      const st = lessonSteps(m)
      expect(st.reduce((a, s) => a + s.minutes, 0)).toBe(m)
      expect(st.every((s) => s.minutes >= 2)).toBe(true)
    }
  })
  it('every rule has something to teach with, and it differs from Python', () => {
    for (const id of MIS_IDS) {
      const l = lessonItems(id, ITEMS)!
      expect(printed(l.example.code, [id])).not.toBe(printed(l.example.code))
      expect(l.exit).toBeTruthy()
    }
  })
  it('pairs each holder with a different student who does not hold the rule', () => {
    const id = pile.stacks[0].id
    const p = seatPairs(rows, id)
    expect(p.length).toBe(pile.stacks[0].students.length)
    const partners = p.map((x) => x.partner)
    expect(new Set(partners).size).toBe(partners.length)
    for (const n of partners) expect(rows.find((r) => r.st.name === n)!.sum.likely).not.toContain(id)
  })
  it('skips the weekend', () => {
    expect(nextSchoolDay(new Date(2026, 11, 24))).toBe('2026-12-25')
    expect(nextSchoolDay(new Date(2026, 11, 25))).toBe('2026-12-28')
  })
  it('writes a calendar file with the right times and escaping', () => {
    const s = lessonIcs({ uid: 'x', title: 'Reteach, now', body: 'a\nb', date: '2026-12-28', time: '09:50', minutes: 15 })
    expect(s).toContain('DTSTART:20261228T095000')
    expect(s).toContain('DTEND:20261228T100500')
    expect(s).toContain('SUMMARY:Reteach\\, now')
    expect(s.split('\r\n').every((l) => l.length <= 75)).toBe(true)
  })
  it('the next job walks from collecting to checking again', () => {
    const job = (x: DeskClass, others: DeskClass[] = []) => nextJob(x, [x, ...others], pile.stacks).title
    expect(job({ ...c, students: [] })).toBe('Collect the work')
    expect(job(c)).toBe('Plan tomorrow')
    const plan = { rule: pile.stacks[0].id, minutes: 15, date: '2026-12-28', time: '09:00', notes: '' }
    expect(job({ ...c, plan })).toBe('Teach it')
    const taught = { ...c, plan: { ...plan, taughtAt: 1 } }
    expect(job(taught)).toBe('Check again')
    expect(job(taught, [{ ...c, id: 'f', followOf: c.id, students: [] }])).toBe('Collect the second check')
    expect(job(taught, [{ ...c, id: 'f', followOf: c.id }])).toBe('See what changed')
  })
})

describe('paper route', () => {
  it('worksheet questions are distinct and the rules it claims are really shown', () => {
    const w = worksheetItems(ITEMS, 8)
    expect(new Set(w.items.map((i) => i.id)).size).toBe(8)
    expect(new Set(w.shows)).toEqual(new Set(w.items.flatMap(rulesShownBy)))
    expect(w.shows.length).toBeGreaterThanOrEqual(16)
  })
  it('reads a pasted spreadsheet, with a heading and a quoted two-line cell', () => {
    const r = rowsFromPaste('Name\tQ1\tQ2\nAda\t[1, 2]\t"3\n4"\nBo\t7 / 8\t', 2)
    expect(r).toEqual([{ name: 'Ada', cells: ['[1, 2]', '3\n4'] }, { name: 'Bo', cells: ['7 / 8', ''] }])
    expect(parseTable('a,"b, ""c"""')).toEqual([['a', 'b, "c"']])
    expect(toLines('7 / 8')).toBe('7\n8')
    expect(typedAnswers(r[1], ITEMS.slice(0, 2), 5)).toEqual([{ itemId: ITEMS[0].id, answer: '7\n8', at: 5 }])
  })
  it('typed-in answers are diagnosed like any others', () => {
    const w = worksheetItems(ITEMS, 10).items
    const cells = w.map((i) => printed(i.code, ['RETURN_PRINTS']).replace(/\n/g, ' / '))
    const s = summarize(replayAnswers(ITEMS, typedAnswers({ name: 'x', cells }, w, 0)))
    expect(s.likely).toEqual(['RETURN_PRINTS'])
    const right = summarize(replayAnswers(ITEMS, typedAnswers({ name: 'x', cells: w.map((i) => printed(i.code).replace(/\n/g, ' / ')) }, w, 0)))
    expect(right.likely).toEqual([])
  })
})
