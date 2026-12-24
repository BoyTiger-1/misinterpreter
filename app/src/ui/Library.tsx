import { useMemo } from 'react'
import { CONCEPTS, MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { detectingItems } from '../engine/practice'
import { printed } from '../engine/session'
import { Split } from './Machines'
import { plural } from './kit'
import type { ReplayTarget } from '../App'

// The 20 rules as a box of index cards.
export function Library({ id, openReplay }: { id?: string; openReplay: (t: ReplayTarget) => void }) {
  const m = MIS_BY_ID[id as MisId] ?? MIS_BY_ID.ALIAS_COPIES
  const items = useMemo(() => detectingItems(m.id), [m])
  const ex = items[0]
  return (
    <div className="lib">
      <nav className="lib-box" aria-label="Wrong rules">
        <h1 className="h1">20 wrong rules</h1>
        <p>Each comes from published research on how beginners read code.</p>
        {CONCEPTS.map((c) => <section key={c}><h2>{c}</h2><ul>{MISCONCEPTIONS.filter((x) => x.concept === c).map((x) => <li key={x.id}><a href={`#/beliefs/${x.id}`} aria-current={x.id === m.id ? 'true' : undefined}>{x.short}</a></li>)}</ul></section>)}
      </nav>
      <article className="card" id="card">
        <p className="card-c">{m.concept}</p>
        <h2 className="h1">{m.short}</h2>
        <dl className="rule-pair"><dt>They think</dt><dd className="think">{m.belief}</dd><dt>Python</dt><dd>{m.truth}</dd></dl>
        <Split code={ex.code} mind={[m.id]} />
        <div className="row"><a className="btn main" href={`#/handout/${m.id}`}>Handout to print</a><button className="btn" onClick={() => openReplay({ code: ex.code, machine: [m.id], title: ex.title })}>Step through it</button><a className="btn" href={`#/fix/${m.id}`}>Practise this rule</a></div>
        <section><h3 className="h3">Questions that show it</h3>
          <table className="tbl"><thead><tr><th>Question</th><th>Python prints</th><th>With this rule</th></tr></thead><tbody>{items.slice(0, 5).map((i) => <tr key={i.id}><td>{i.title}</td><td><pre>{printed(i.code)}</pre></td><td><pre>{printed(i.code, [m.id])}</pre></td></tr>)}</tbody></table></section>
        <p className="fine">{plural(items.length, 'built-in question')} can show this rule{items.length > 5 && '; the five shortest are listed'}. Source: {m.source}.</p>
      </article>
    </div>
  )
}
