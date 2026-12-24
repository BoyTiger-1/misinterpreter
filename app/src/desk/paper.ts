// The paper route: choose questions for a printed worksheet, then read back answers a teacher types
// or pastes from a spreadsheet. The answers go through the same engine as everyone else's.
import { MISCONCEPTIONS, type MisId } from '../engine/misconceptions'
import { machineOutput } from '../engine/diagnose'
import type { Item } from '../engine/items'
import type { Answer } from '../engine/session'

export const SHEET_SIZES = [6, 8, 10]

export function rulesShownBy(item: Item): MisId[] {
  const py = machineOutput(item.code, []).join('\n')
  return MISCONCEPTIONS.filter((m) => machineOutput(item.code, [m.id]).join('\n') !== py).map((m) => m.id)
}

// Take the question that shows the most rules not shown yet; once all are shown, start a second pass
// so rules get seen twice. Ties go to the shorter program.
export function worksheetItems(pool: Item[], n: number): { items: Item[]; shows: MisId[] } {
  const info = pool.map((item) => ({ item, ids: rulesShownBy(item), len: item.code.split('\n').length }))
  const seen = new Map<MisId, number>()
  const picked: Item[] = []
  while (picked.length < n && info.length) {
    const score = (x: (typeof info)[number]) => x.ids.reduce((s, id) => s + 1 / 4 ** (seen.get(id) ?? 0), 0)
    let best = 0
    for (let i = 1; i < info.length; i++) {
      const d = score(info[i]) - score(info[best])
      if (d > 1e-9 || (Math.abs(d) <= 1e-9 && info[i].len < info[best].len)) best = i
    }
    const [x] = info.splice(best, 1)
    if (!x.ids.length) break
    x.ids.forEach((id) => seen.set(id, (seen.get(id) ?? 0) + 1))
    picked.push(x.item)
  }
  return { items: picked.sort((a, b) => a.code.split('\n').length - b.code.split('\n').length), shows: MISCONCEPTIONS.filter((m) => seen.has(m.id)).map((m) => m.id) }
}

// Tab or comma separated text with quoted cells, as copied from Sheets or Excel.
export function parseTable(text: string): string[][] {
  const sep = text.includes('\t') ? '\t' : ','
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  const s = text.replace(/\r\n?/g, '\n')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) { rows[rows.length - 1].push(cell); cell = '' }
    else if (ch === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]) }
    else cell += ch
  }
  rows[rows.length - 1].push(cell)
  return rows.filter((r) => r.some((c) => c.trim()))
}

export interface TypedRow { name: string; cells: string[] }
// First column is the name, then one column per question. A first row that starts with "name" or "student" is a heading.
export function rowsFromPaste(text: string, questions: number): TypedRow[] {
  const t = parseTable(text)
  if (t.length && /^\s*(name|student)/i.test(t[0][0])) t.shift()
  return t.map((r) => ({ name: r[0].trim(), cells: Array.from({ length: questions }, (_, i) => r[i + 1] ?? '') }))
}

// " / " stands for a new line, so a two-line answer fits on one line of a spreadsheet. Blank cells are left out, not marked wrong.
export const toLines = (cell: string) => cell.split(/\s+\/\s+|\n/).map((l) => l.trimEnd()).join('\n').trim()
export function typedAnswers(row: TypedRow, items: Item[], at: number): Answer[] {
  return items.map((it, i) => ({ itemId: it.id, answer: toLines(row.cells[i] ?? ''), at })).filter((a) => a.answer !== '')
}
