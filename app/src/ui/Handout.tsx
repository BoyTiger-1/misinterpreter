import { useMemo } from 'react'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { detectingItems } from '../engine/practice'
import { printed } from '../engine/session'
import { useData, poolOf } from '../store'
import { Code } from './Code'
import { Split } from './Machines'
import { cleanName, Icon, isSample, useRows } from './kit'
import type { ReplayTarget } from '../App'

// A printable sheet for one wrong rule: a worked example, three questions, and a key that also says
// what a student still using the rule will write.
export function Handout({ id, classId, openReplay }: { id: string; classId?: string; openReplay: (t: ReplayTarget) => void }) {
  const m = MIS_BY_ID[id as MisId]
  const data = useData()
  const c = classId ? data.classes.find((x) => x.id === classId) : undefined
  const rows = useRows(c)
  const items = useMemo(() => { if (!m) return []; const own = detectingItems(m.id, c ? poolOf(c) : undefined); return own.length ? own : detectingItems(m.id) }, [m, c])
  if (!m) return <div className="blank"><div><h1 className="h1">There’s no handout for that.</h1><a className="btn main" href="#/beliefs">See the 20 wrong rules</a></div></div>
  const [example, ...rest] = items
  const qs = rest.slice(0, 3)
  const held = rows.filter((r) => r.sum.likely.includes(m.id)).length
  return (
    <div className="handout">
      <div className="row ho-bar no-print">
        <a className="btn" href={c ? `#/class/${c.id}/tomorrow` : `#/beliefs/${m.id}`}><Icon n="prev" />{c ? 'Back to the lesson' : 'Back to the rule'}</a>
        <button className="btn" onClick={() => openReplay({ code: example.code, machine: [m.id], title: example.title })}>Step through the example</button>
        <button className="btn main" onClick={() => window.print()}><Icon n="print" />Print or save as PDF</button>
      </div>
      <article className="sheet ho print-page">
        <header><h1 className="h1">{m.short}</h1>{c && rows.length > 0 && <p>{held} of {rows.length} students in {cleanName(c)}{isSample(c) && ' (made up)'} show this rule.</p>}</header>
        <dl className="rule-pair"><dt>Some think</dt><dd className="think">{m.belief}</dd><dt>Python</dt><dd>{m.truth}</dd></dl>
        <section><h2 className="h3">1. Show it</h2><p>Ask everyone to predict the output first. Then compare.</p><Split code={example.code} mind={[m.id]} /></section>
        {qs.length > 0 && <section><h2 className="h3">2. Ask it</h2><ol className="ho-qs">{qs.map((q) => <li key={q.id}><h3>{q.title}</h3><Code code={q.code} compact /><div className="ws-lines"><i /><i /></div></li>)}</ol></section>}
        {qs.length > 0 && <section className="ho-key"><h2 className="h3">Answer key for the teacher</h2>
          <table className="tbl"><thead><tr><th>Question</th><th>Python prints</th><th>Still using the rule</th></tr></thead><tbody>{qs.map((q, i) => <tr key={q.id}><td>{i + 1}. {q.title}</td><td><pre>{printed(q.code)}</pre></td><td><pre>{printed(q.code, [m.id])}</pre></td></tr>)}</tbody></table>
          <p className="fine">Both columns come from running the program, with and without this one rule. A student who holds a second wrong rule may write something else.</p></section>}
        <p className="fine">Rule documented in {m.source}.</p>
      </article>
    </div>
  )
}
