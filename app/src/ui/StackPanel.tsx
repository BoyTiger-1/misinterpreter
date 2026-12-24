import type { ReactNode } from 'react'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import type { SortedPile } from '../desk/pile'
import { exampleFor } from '../engine/session'
import { SHOWN, type StackKey } from './Desk'
import { Hand, Icon, plural, SlipCard } from './kit'
import type { ReplayTarget } from '../App'

// The sheet beside the desk: what one stack means, who is in it, and what to do about it.
export function StackPanel({ pile, selected, onSelect, students, classId, primary, note, openReplay }: {
  pile: SortedPile; selected: StackKey; onSelect: (k: StackKey) => void; students: number; classId?: string
  primary: (rule: MisId) => ReactNode; note?: ReactNode; openReplay?: (t: ReplayTarget) => void
}) {
  const go = (id: string) => (classId ? `#/class/${classId}/s/${id}` : undefined)
  if (selected === 'right') return (
    <div className="panel">
      <h2 className="h2">{plural(pile.right.length, 'answer')} you can skip</h2>
      <p>These print exactly what Python prints. That is {Math.round((pile.right.length / Math.max(1, pile.total)) * 100)}% of the {pile.total} answers handed in.</p>
      {pile.stacks[0] && <button className="btn main" onClick={() => onSelect(pile.stacks[0].id)}>Back to the first stack</button>}
      {note}
    </div>
  )
  if (selected === 'rest') {
    const more = pile.stacks.slice(SHOWN)
    return (
      <div className="panel">
        <h2 className="h2">Smaller stacks</h2>
        {more.length > 0 && <ul className="more-list">{more.map((s) => <li key={s.id}><button onClick={() => onSelect(s.id)}><b>{s.students.length}</b><span>{MIS_BY_ID[s.id].short}</span><Icon n="next" /></button></li>)}</ul>}
        <p>{plural(pile.loose.length, 'wrong answer')} did not point to a rule we are at least 50% sure of. Most are slips, or a student who shows a rule only once.</p>
        {pile.loose[0] && <SlipCard slip={pile.loose[0]} href={go(pile.loose[0].studentId)} />}
        {note}
      </div>
    )
  }
  const i = pile.stacks.findIndex((s) => s.id === selected)
  const s = pile.stacks[i]
  if (!s) return (
    <div className="panel">
      <h2 className="h2">No wrong rule stands out.</h2>
      <p>No student reached 50% on any of the 20 rules. {pile.loose.length > 0 && `${plural(pile.loose.length, 'answer')} were wrong, but they look like slips.`}</p>
      {note}
    </div>
  )
  const m = MIS_BY_ID[s.id]
  const slip = s.slips[0]
  const ex = exampleFor(s.id)
  return (
    <div className="panel" key={s.id}>
      <div className="panel-top">
        <p className="count"><b>{s.students.length}</b> of {students} students</p>
        <div className="step">
          <button className="round" onClick={() => onSelect(pile.stacks[i - 1].id)} disabled={i === 0} aria-label="Bigger stack"><Icon n="prev" /></button>
          <button className="round" onClick={() => onSelect(pile.stacks[i + 1].id)} disabled={i === pile.stacks.length - 1} aria-label="Next stack"><Icon n="next" /></button>
        </div>
      </div>
      <h2 className="h2">{m.short}</h2>
      <dl className="rule-pair">
        <dt>They think</dt><dd className="think">{m.belief}</dd>
        <dt>Python</dt><dd>{m.truth}</dd>
      </dl>
      {primary(s.id)}
      <ul className="names" aria-label="Students in this stack">{s.students.map((r) => <li key={r.st.id}>{classId ? <a href={go(r.st.id)}><Hand name={r.st.name}>{r.st.name}</Hand></a> : <Hand name={r.st.name}>{r.st.name}</Hand>}</li>)}</ul>
      {slip && <SlipCard slip={slip} href={go(slip.studentId)} />}
      {openReplay && ex && <button className="btn" onClick={() => openReplay({ code: slip?.turn.item.code ?? ex.code, machine: [s.id], title: slip?.turn.item.title ?? ex.title })}>Watch it go wrong, line by line</button>}
      {note}
    </div>
  )
}
