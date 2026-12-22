import { useMemo } from 'react'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { detectingItems } from '../engine/practice'
import { printed } from '../engine/session'
import { useData, poolOf } from '../store'
import { Code } from './Code'
import { SplitStatic } from './Machines'
import { useAnalysis } from './Teach'
import type { ReplayTarget } from '../App'

// A printable reteach sheet for one wrong rule: a worked split, questions to ask, and an answer key
// that also says what a student still holding the rule will write.
export function Handout({ id, classId, openReplay }: { id: string; classId?: string; openReplay: (t: ReplayTarget) => void }) {
  const m = MIS_BY_ID[id as MisId]
  const data = useData()
  const c = classId ? data.classes.find((x) => x.id === classId) : undefined
  const rows = useAnalysis(c)
  const items = useMemo(() => (m ? detectingItems(m.id, c ? poolOf(c) : undefined) : []), [m, c])
  if (!m || items.length === 0) return <div className="empty"><h1 className="display">No handout for that rule.</h1><a className="btn btn-ink" href="#/beliefs">See all 20 rules</a></div>
  const [example, ...rest] = items
  const qs = rest.slice(0, 3)
  const held = rows.filter((r) => r.sum.likely.includes(m.id)).length

  return (
    <article className="handout printable">
      <div className="ho-bar no-print">
        {c ? <a href={`#/class/${c.id}`}>← {c.name}</a> : <a href="#/beliefs">← The 20 beliefs</a>}
        <span className="right" />
        <button className="btn" onClick={() => openReplay({ code: example.code, machine: [m.id], title: example.title })}>Step through it</button>
        <button className="btn btn-ink" onClick={() => window.print()}>Print or save as PDF</button>
      </div>

      <header className="ho-head">
        <h1 className="display">Reteach: {m.short.charAt(0).toLowerCase() + m.short.slice(1)}</h1>
        {c && rows.length > 0 && <p className="ho-count"><b>{held}</b> of {rows.length} students in {c.name} were found to hold this rule.</p>}
        <div className="belief-pair">
          <p><span className="bp-k head">What some students believe</span>{m.belief}</p>
          <p><span className="bp-k py">What Python does</span>{m.truth}</p>
        </div>
      </header>

      <section className="ho-sec">
        <h2 className="section-title">1. Show it: “{example.title}”</h2>
        <p className="ho-note">Ask the class to predict the output first. Then run both versions side by side. They agree until the marked line; that line is where the explanation starts.</p>
        <SplitStatic code={example.code} mind={[m.id]} rightLabel="Python with the wrong rule" />
      </section>

      {qs.length > 0 && (
        <section className="ho-sec">
          <h2 className="section-title">2. Ask it: predict the output</h2>
          <ol className="ho-qs">
            {qs.map((q) => (
              <li key={q.id}>
                <h3>{q.title}</h3>
                <Code code={q.code} compact />
                <div className="ho-lines" aria-hidden="true"><span /><span /><span /></div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {qs.length > 0 && (
        <section className="ho-sec ho-key">
          <h2 className="section-title">Answer key, with the tell-tale wrong answer</h2>
          <table className="dtable">
            <thead><tr><th>Question</th><th>Python prints</th><th>A student still holding the rule writes</th></tr></thead>
            <tbody>
              {qs.map((q, i) => (
                <tr key={q.id}><td>{i + 1}. {q.title}</td><td><pre className="key py">{printed(q.code)}</pre></td><td><pre className="key head">{printed(q.code, [m.id])}</pre></td></tr>
              ))}
            </tbody>
          </table>
          <p className="ho-note">Answers come from running each program on Misinterpreter's interpreter with and without this one rule. A student may hold other rules too, so their answer can differ from both columns.</p>
        </section>
      )}
      <p className="src">Rule documented in {m.source}.</p>
    </article>
  )
}
