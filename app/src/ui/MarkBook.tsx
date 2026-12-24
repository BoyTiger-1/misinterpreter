import { useMemo, useState } from 'react'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { download, useData } from '../store'
import { ConceptMap } from './ConceptMap'
import { cleanName, Hand, Icon, isSample, pct, useRows } from './kit'
import { go } from '../App'

// white paper -> red pen
const LO = [255, 255, 255], HI = [199, 15, 58]
const ramp = (p: number) => { const t = Math.pow(Math.max(0, Math.min(1, p)), 0.8); return `rgb(${LO.map((l, i) => Math.round(l + (HI[i] - l) * t)).join(',')})` }

export function MarkBook({ classId }: { classId: string }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const rows = useRows(c)
  const [all, setAll] = useState(false)
  const [find, setFind] = useState('')
  const [by, setBy] = useState<'rules' | 'name' | 'right'>('rules')
  const count = useMemo(() => Object.fromEntries(MISCONCEPTIONS.map((m) => [m.id, rows.filter((r) => r.sum.likely.includes(m.id)).length])) as Record<MisId, number>, [rows])
  const share = useMemo(() => Object.fromEntries(MISCONCEPTIONS.map((m) => [m.id, rows.length ? count[m.id] / rows.length : 0])) as Record<MisId, number>, [count, rows])
  if (!c) return null
  if (!rows.length) return <div className="blank"><div><h1 className="h1">The mark book is empty.</h1><p className="lead">It fills in when the first work is handed in.</p><a className="btn main" href={`#/class/${classId}/collect`}>Collect the work</a></div></div>
  const max = (id: MisId) => Math.max(...rows.map((r) => r.sum.marginals[id]))
  const cols = MISCONCEPTIONS.filter((m) => all || max(m.id) >= 0.25).sort((a, b) => count[b.id] - count[a.id] || max(b.id) - max(a.id))
  const q = find.trim().toLowerCase()
  const list = rows.filter((r) => r.st.name.toLowerCase().includes(q)).sort((a, b) => (by === 'name' ? 0 : by === 'right' ? a.sum.correct / Math.max(1, a.sum.total) - b.sum.correct / Math.max(1, b.sum.total) : b.sum.likely.length - a.sum.likely.length) || a.st.name.localeCompare(b.st.name))
  const right = rows.reduce((s, r) => s + r.sum.correct, 0), total = rows.reduce((s, r) => s + r.sum.total, 0)
  function csv() {
    const esc = (s: string) => `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`
    const head = ['name', 'submitted', 'questions', 'matched_python', 'likely_wrong_rules', ...MISCONCEPTIONS.map((m) => m.short)]
    const lines = rows.map((r) => [esc(r.st.name), new Date(r.st.submittedAt).toISOString(), r.sum.total, r.sum.correct, esc(r.sum.likely.map((id) => MIS_BY_ID[id].short).join('; ')), ...MISCONCEPTIONS.map((m) => r.sum.marginals[m.id].toFixed(3))].join(','))
    download(`${cleanName(c!).replace(/\W+/g, '-')}-mark-book.csv`, [head.map((h) => `"${h.replace(/"/g, '""')}"`).join(','), ...lines].join('\n'), 'text/csv')
  }
  return (
    <div className="marks">
      <div className="page-top">
        <h1 className="h1">Mark book</h1>
        <p className="lead">{cleanName(c)}{isSample(c) && ' (made-up students)'}. {rows.length} students, {right} of {total} answers right. {rows.filter((r) => r.sum.likely.length).length} students show at least one wrong rule.</p>
      </div>
      <div className="mb-tools no-print">
        <label className="find"><span className="sr-only">Find a student</span><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a student" /></label>
        <label className="pick">Order by<select value={by} onChange={(e) => setBy(e.target.value as typeof by)}><option value="rules">most wrong rules</option><option value="right">fewest right</option><option value="name">name</option></select></label>
        <label className="tickbox"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />All 20 rules</label>
        <span className="row end"><button className="btn" onClick={csv}><Icon n="down" />Spreadsheet</button><button className="btn" onClick={() => window.print()}><Icon n="print" />Print</button></span>
      </div>
      <div className="ledger">
        <table>
          <thead><tr><th scope="col" className="mb-name">Student</th><th scope="col" className="mb-right">Right</th>{cols.map((m) => <th scope="col" key={m.id} className="mb-col"><a href={`#/beliefs/${m.id}`}>{m.short}</a></th>)}</tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.st.id} onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) go(`/class/${classId}/s/${r.st.id}`) }}>
              <th scope="row" className="mb-name"><a href={`#/class/${classId}/s/${r.st.id}`}><Hand name={r.st.name}>{r.st.name}</Hand></a></th>
              <td className="mb-right">{r.sum.correct}/{r.sum.total}</td>
              {cols.map((m) => { const p = r.sum.marginals[m.id]; return <td key={m.id} className={`mb-cell ${p >= 0.5 ? 'hot' : ''}`} style={{ background: ramp(p) }} title={`${r.st.name}: ${m.short}, ${pct(p)} sure`}>{p >= 0.5 ? pct(p) : <span className="sr-only">{pct(p)}</span>}</td> })}
            </tr>))}
            {!list.length && <tr><td colSpan={cols.length + 2} className="none">No student called “{find}”.</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" className="mb-name">Students</th><td className="mb-right" />{cols.map((m) => <td key={m.id}>{count[m.id] || ''}</td>)}</tr></tfoot>
        </table>
      </div>
      <p className="fine mb-key"><span className="ramp" style={{ background: `linear-gradient(90deg, ${ramp(0)}, ${ramp(0.5)}, ${ramp(1)})` }} />How sure the engine is that the student holds each rule, from 0% to 100%. Numbers show from 50%.</p>
      <section className="mb-map">
        <div><h2 className="h2">Where the trouble starts</h2><p>Arrows run from one part of the course to the parts built on it. If two linked boxes are red, the earlier one is worth teaching first.</p></div>
        <ConceptMap marg={share} hi={0.15} lo={0.05} caption="Red: at least 15% of the class holds a wrong rule there. Pink: at least 5%." />
      </section>
    </div>
  )
}
