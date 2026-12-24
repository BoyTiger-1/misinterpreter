import { useMemo, useRef, useState } from 'react'
import { ITEMS } from '../engine/items'
import { MISCONCEPTIONS } from '../engine/misconceptions'
import { rowsFromPaste, SHEET_SIZES, typedAnswers, worksheetItems, type TypedRow } from '../desk/paper'
import type { DeskClass } from '../desk/pile'
import { addResults, decode, encode, joinPayload, poolOf, setData, uid, useData, type ResultPayload, type StudentResult } from '../store'
import { Code } from './Code'
import { cleanName, Icon, patchClass, plural } from './kit'
import { go } from '../App'

const blankRow = (n: number): TypedRow => ({ name: '', cells: Array(n).fill('') })

// Three ways for work to reach the desk: a link, paper, or this device.
export function Collect({ classId }: { classId: string }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId) as DeskClass
  const [way, setWay] = useState<'link' | 'paper'>(c.sheet ? 'paper' : 'link')
  const [msg, setMsg] = useState('')
  const [link, setLink] = useState('')
  const [paste, setPaste] = useState('')
  const file = useRef<HTMLInputElement>(null)

  async function copyLink() {
    const url = `${location.origin}${location.pathname}#/join/${await encode(joinPayload(c))}`
    setLink(url)
    try { await navigator.clipboard.writeText(url); setMsg('Link copied. Paste it where your students will see it.') } catch { setMsg('Select the link below and copy it.') }
  }
  function report(r: { added: number; updated: number; wrongClass: number }, bad: number) {
    const parts = [`${plural(r.added, 'result')} added`]
    if (r.updated) parts.push(`${r.updated} updated`)
    if (r.wrongClass) parts.push(`${r.wrongClass} from a different class, skipped`)
    if (bad) parts.push(`${bad} could not be read`)
    setMsg(parts.join(', ') + '.')
  }
  async function addCodes() {
    const ok: ResultPayload[] = []; let bad = 0
    for (const code of paste.split(/\s+/).map((s) => s.trim()).filter(Boolean)) {
      try { const r = await decode<ResultPayload>(code); if (r.kind === 'misinterpreter-result') ok.push(r); else bad++ } catch { bad++ }
    }
    report(addResults(classId, ok, 'code'), bad); setPaste('')
  }
  async function addFiles(files: FileList | null) {
    if (!files) return
    const ok: ResultPayload[] = []; let bad = 0
    for (const f of Array.from(files)) { try { const r = JSON.parse(await f.text()); if (r.kind === 'misinterpreter-result') ok.push(r); else bad++ } catch { bad++ } }
    report(addResults(classId, ok, 'file'), bad)
    if (file.current) file.current.value = ''
  }
  function togglePool(qid: string, on: boolean) {
    const q = data.questions.find((x) => x.id === qid)
    if (!q) return
    patchClass(classId, { custom: on ? [...c.custom.filter((y) => y.id !== qid), q] : c.custom.filter((y) => y.id !== qid) })
    setMsg('Questions changed. Copy the link again so new students get them.')
  }
  function remove() {
    if (!confirm(`Delete “${cleanName(c)}” and the ${plural(c.students.length, 'result')} in it from this device?`)) return
    setData((d) => ({ ...d, classes: d.classes.filter((x) => x.id !== classId) })); go('/teach')
  }

  return (
    <div className="collect">
      <div className="page-top no-print">
        <h1 className="h1">Collect the work</h1>
        <p className="lead">{cleanName(c)}: {c.students.length ? `${c.students.length} handed in so far.` : 'nothing handed in yet.'} {c.students.length > 0 && <a href={`#/class/${c.id}`}>Sort them</a>}</p>
      </div>
      <div className="ways no-print" role="tablist" aria-label="How students answer">
        <button role="tab" aria-selected={way === 'link'} onClick={() => setWay('link')}><b>On a screen</b><span>Send a link. Questions adapt to each student.</span></button>
        <button role="tab" aria-selected={way === 'paper'} onClick={() => setWay('paper')}><b>On paper</b><span>Print a worksheet, then type the answers in.</span></button>
      </div>
      {msg && <p className="toast no-print" role="status"><Icon n="check" />{msg}{c.students.length > 0 && /added/.test(msg) && <a href={`#/class/${c.id}`}>See the stacks</a>}<button className="link" onClick={() => setMsg('')}>Close</button></p>}

      {way === 'link' ? (
        <div className="collect-grid no-print">
          <section className="sheet tray out">
            <h2 className="h2">Send it out</h2>
            <p>Each student opens the link, types a name and answers up to {c.maxQuestions} short questions. About {Math.round(c.maxQuestions * 0.8)} minutes.</p>
            <button className="btn main" onClick={copyLink}><Icon n="link" />Copy the class link</button>
            {link && <textarea className="codebox" readOnly rows={3} value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Class link" />}
            <a className="btn" href={`#/class/${c.id}/run`}>Use this device instead</a>
          </section>
          <section className="sheet tray in">
            <h2 className="h2">Take it in</h2>
            <p>At the end each student gets a short code or a file. Paste as many codes as you like.</p>
            <label className="field" htmlFor="codes">Result codes<textarea id="codes" className="codebox" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="One code per line" spellCheck={false} /></label>
            <div className="row"><button className="btn main" onClick={addCodes} disabled={!paste.trim()}>Add codes</button><label className="btn file">Choose files<input ref={file} type="file" accept=".json,application/json" multiple onChange={(e) => addFiles(e.target.files)} /></label></div>
          </section>
          <section className="tray-foot">
            <details><summary>Questions in this class ({poolOf(c).length})</summary>
              <p>{c.bankIds.length === ITEMS.length ? `All ${ITEMS.length} built-in questions` : plural(c.bankIds.length, 'built-in question')}{c.custom.length ? `, and ${c.custom.length} of yours` : ''}. The next question is always the one that best separates the rules still in play.</p>
              {data.questions.map((q) => <label key={q.id} className="tickbox"><input type="checkbox" checked={c.custom.some((x) => x.id === q.id)} onChange={(e) => togglePool(q.id, e.target.checked)} />{q.title}</label>)}
              {!data.questions.length && <p><a href="#/studio">Write your own question</a></p>}
            </details>
            <button className="btn quiet" onClick={remove}>Delete this class</button>
          </section>
        </div>
      ) : <Paper c={c} say={setMsg} />}
    </div>
  )
}

function Paper({ c, say }: { c: DeskClass; say: (s: string) => void }) {
  const pool = useMemo(() => poolOf(c), [c.bankIds, c.custom]) // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = c.sheet ? c.sheet.map((id) => pool.find((i) => i.id === id)).filter((x) => !!x) : null
  const [n, setN] = useState(chosen?.length && SHEET_SIZES.includes(chosen.length) ? chosen.length : 8)
  const auto = useMemo(() => worksheetItems(pool, n), [pool, n])
  const items = chosen && chosen.length === n ? chosen : auto.items
  const [rows, setRows] = useState<TypedRow[]>(() => Array.from({ length: 5 }, () => blankRow(items.length)))
  const [bulk, setBulk] = useState('')
  const filled = rows.filter((r) => r.name.trim() && r.cells.some((x) => x.trim()))
  const nameless = rows.filter((r) => !r.name.trim() && r.cells.some((x) => x.trim())).length
  const keep = () => patchClass(c.id, { sheet: items.map((i) => i.id) })
  const size = (k: number) => { setN(k); if (c.sheet) patchClass(c.id, { sheet: undefined }); setRows((rs) => rs.map((r) => ({ ...r, cells: Array.from({ length: k }, (_, i) => r.cells[i] ?? '') }))) }
  const edit = (r: number, f: (x: TypedRow) => TypedRow) => setRows((rs) => { const next = rs.map((x, i) => (i === r ? f(x) : x)); if (r === rs.length - 1) next.push(blankRow(items.length)); return next })
  function add() {
    const at = Date.now()
    const made: StudentResult[] = filled.map((r) => ({ id: uid('st'), name: r.name.trim(), submittedAt: at, via: 'device', answers: typedAnswers(r, items, at) }))
    setData((d) => ({ ...d, classes: d.classes.map((x) => (x.id === c.id ? { ...x, students: [...x.students, ...made] } : x)) }))
    keep(); setRows(Array.from({ length: 5 }, () => blankRow(items.length)))
    say(`${plural(made.length, 'student')} added.`)
  }
  function usePaste() {
    const got = rowsFromPaste(bulk, items.length)
    if (!got.length) return
    setRows([...rows.filter((r) => r.name.trim() || r.cells.some((x) => x.trim())), ...got, blankRow(items.length)]); setBulk('')
    say(`${plural(got.length, 'row')} filled in below. Check them, then add them to the class.`)
  }
  return (
    <div className="paper-way">
      <section className="ws-side no-print">
        <h2 className="h2">1. Print the worksheet</h2>
        <label className="field" htmlFor="wsn">How many questions?<select id="wsn" value={n} onChange={(e) => size(Number(e.target.value))}>{SHEET_SIZES.map((k) => <option key={k} value={k}>{k} questions</option>)}</select></label>
        <p>These {items.length} can show {worksheetShows(items)} of the {MISCONCEPTIONS.length} wrong rules. Everyone gets the same questions, so paper finds less than the link does.</p>
        <button className="btn main" onClick={() => { keep(); setTimeout(() => window.print(), 60) }}><Icon n="print" />Print the worksheet</button>
      </section>
      <div className="ws-scroll">
        <article className="ws print-page">
          <header><p>Name</p><p>Date</p></header>
          <h2>What does each program print?</h2>
          <p>Write exactly what you think Python prints. If it crashes, write “error”. This is not graded.</p>
          <ol>{items.map((it) => <li key={it.id}><Code code={it.code} compact /><div className="ws-lines"><i /><i /></div></li>)}</ol>
        </article>
      </div>
      <section className="type-in no-print">
        <h2 className="h2">2. Type in what they wrote</h2>
        <p>Use <kbd>/</kbd> with a space on each side for a new line. Leave a cell empty if they left it blank.</p>
        <div className="grid-scroll">
          <table className="typein">
            <thead><tr><th scope="col">Name</th>{items.map((it, i) => <th scope="col" key={it.id}>{i + 1}<span>{it.title}</span></th>)}</tr></thead>
            <tbody>{rows.map((r, ri) => (
              <tr key={ri}>
                <th scope="row"><input aria-label={`Name, row ${ri + 1}`} value={r.name} onChange={(e) => edit(ri, (x) => ({ ...x, name: e.target.value }))} /></th>
                {items.map((it, i) => <td key={it.id}><input aria-label={`Row ${ri + 1}, question ${i + 1}`} value={(r.cells[i] ?? '').replace(/\n/g, ' / ')} spellCheck={false} autoCapitalize="off" onChange={(e) => edit(ri, (x) => ({ ...x, cells: x.cells.map((y, k) => (k === i ? e.target.value : y)) }))} /></td>)}
              </tr>))}</tbody>
          </table>
        </div>
        <div className="row"><button className="btn main" onClick={add} disabled={!filled.length || nameless > 0}>{filled.length ? `Add ${plural(filled.length, 'student')} to the class` : 'Add to the class'}</button>{nameless > 0 && <span className="warn">{plural(nameless, 'row')} still {nameless === 1 ? 'needs' : 'need'} a name.</span>}</div>
        <details><summary>Paste from a spreadsheet instead</summary>
          <p>Copy the cells from Sheets or Excel: names in the first column, then one column per question, in the order above.</p>
          <textarea className="codebox" rows={4} value={bulk} onChange={(e) => setBulk(e.target.value)} aria-label="Cells copied from a spreadsheet" spellCheck={false} />
          <button className="btn" onClick={usePaste} disabled={!bulk.trim()}>Fill in the rows</button>
        </details>
      </section>
    </div>
  )
}
function worksheetShows(items: { code: string; id: string; title: string }[]) { return worksheetItems(items, items.length).shows.length }
