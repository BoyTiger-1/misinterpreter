import { useMemo } from 'react'
import { ITEMS } from '../engine/items'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { compareRounds, followUpBankIds } from '../engine/practice'
import { sortPile, type DeskClass } from '../desk/pile'
import { setData, uid, useData, type ClassRoom } from '../store'
import { FIX_P, makeSampleFollowUp } from './sampleClass'
import { cleanName, Pile, Hand, isSample, plural, useRows } from './kit'
import { go } from '../App'

// Did it work? A short second check on the same students, compared by name.
export function Check({ classId }: { classId: string }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId) as DeskClass
  const first = (c.followOf ? data.classes.find((x) => x.id === c.followOf) : c) as DeskClass | undefined
  const second = c.followOf ? c : data.classes.find((x) => x.followOf === c.id)
  const before = useRows(first), after = useRows(second)
  const pile = useMemo(() => sortPile(before), [before])
  const cmp = useMemo(() => compareRounds(before.map((r) => ({ name: r.st.name, likely: r.sum.likely })), after.map((r) => ({ name: r.st.name, likely: r.sum.likely }))), [before, after])
  const bank = first?.bankIds
  const ids = useMemo(() => (bank ? followUpBankIds(pile.stacks.map((s) => s.id), ITEMS.filter((i) => bank.includes(i.id))) : []), [bank, pile])
  if (!first) return <div className="blank"><div><h1 className="h1">The first check is gone.</h1><p className="lead">This second check needs the class it was made from, and that class was deleted. You can still see its stacks.</p><a className="btn main" href={`#/class/${classId}`}>See the stacks</a></div></div>
  if (!before.length || !pile.stacks.length) return <div className="blank"><div><h1 className="h1">Nothing to check yet.</h1><p className="lead">{before.length ? 'No wrong rule was found the first time.' : 'Collect the first round of work, teach from it, then come back here.'}</p><a className="btn main" href={`#/class/${classId}/${before.length ? 'marks' : 'collect'}`}>{before.length ? 'Open the mark book' : 'Collect the work'}</a></div></div>
  const start = () => {
    const f: ClassRoom = { id: uid('c'), name: `${first.name} · follow-up`, createdAt: Date.now(), bankIds: ids, custom: [], maxQuestions: Math.min(8, ids.length), students: [], followOf: first.id }
    setData((d) => ({ ...d, classes: [f, ...d.classes] })); go(`/class/${f.id}/collect`)
  }
  const simulate = () => { const f = makeSampleFollowUp(first, ids); setData((d) => ({ ...d, classes: [f, ...d.classes] })); go(`/class/${f.id}/check`) }

  if (!second) return (
    <div className="check">
      <div className="check-start">
        <h1 className="h1 huge">Did it stick?</h1>
        <p className="lead">Give the same students a short second check: up to {Math.min(8, ids.length)} questions each, all chosen because they can show the {plural(pile.stacks.length, 'wrong rule')} you found.</p>
        <button className="btn main big" onClick={start} disabled={!ids.length}>Make the second check</button>
        {isSample(first) && <p className="sim"><button className="btn" onClick={simulate}>Try it with the made-up class</button><span>This assumes each student drops each rule with a {Math.round(FIX_P * 100)}% chance. It shows how the page works, not how well teaching works.</span></p>}
      </div>
      <Board first={pile.stacks.map((s) => ({ id: s.id, names: s.students.map((r) => r.st.name) }))} />
    </div>
  )
  if (!after.length) return (
    <div className="check">
      <div className="check-start">
        <h1 className="h1 huge">Waiting for the second check.</h1>
        <p className="lead">It is made, but nobody has handed it in. Send it to the same students and ask them to type the same name.</p>
        <a className="btn main big" href={`#/class/${second.id}/collect`}>Collect the second check</a>
      </div>
      <Board first={pile.stacks.map((s) => ({ id: s.id, names: s.students.map((r) => r.st.name) }))} />
    </div>
  )
  const found = cmp.matched.reduce((n, r) => n + r.before.length, 0), gone = cmp.matched.reduce((n, r) => n + r.cleared.length, 0)
  const state = new Map<string, 'gone' | 'still'>()
  cmp.matched.forEach((r) => { r.cleared.forEach((id) => state.set(r.name + id, 'gone')); r.still.forEach((id) => state.set(r.name + id, 'still')) })
  const fresh = cmp.matched.flatMap((r) => r.appeared.map((id) => ({ name: r.name, id })))
  return (
    <div className="check done">
      <div className="check-top"><div className="check-start">
        <h1 className="h1 huge">{gone} of {found} cases are gone.</h1>
        <p className="lead">{cleanName(first)}{isSample(first) && ' (made-up students)'}, {plural(cmp.matched.length, 'student')} matched by name. A case is one student using one wrong rule. “Gone” means the engine is now under 50% sure, after questions chosen to show that rule. It is a good sign, not proof.</p>
        {isSample(first) && <p className="sim"><b>Simulated.</b> Each made-up student drops each rule with a {Math.round(FIX_P * 100)}% chance, so this number says nothing about real teaching.</p>}
        <div className="row no-print"><a className="btn main" href={`#/class/${second.id}`}>See the new stacks</a><button className="btn" onClick={() => window.print()}>Print this</button></div>
      </div><div className="versus no-print"><div><Pile n={found} big /><p>First time: {found}</p></div><div><Pile n={found - gone} big /><p>Still there: {found - gone}</p></div></div></div>
      <Board first={pile.stacks.map((s) => ({ id: s.id, names: s.students.map((r) => r.st.name) }))} state={(n, id) => state.get(n + id)} />
      {(fresh.length > 0 || cmp.unmatched.length > 0) && <div className="check-more">
        {fresh.length > 0 && <section><h2 className="h2">New this time</h2><ul>{fresh.map((f) => <li key={f.name + f.id}><Hand name={f.name}>{f.name}</Hand> {MIS_BY_ID[f.id].short}</li>)}</ul></section>}
        {cmp.unmatched.length > 0 && <section><h2 className="h2">No match in the first round</h2><p>{cmp.unmatched.join(', ')}. The name was probably typed differently.</p></section>}
      </div>}
    </div>
  )
}

function Board({ first, state }: { first: { id: MisId; names: string[] }[]; state?: (name: string, id: MisId) => 'gone' | 'still' | undefined }) {
  return (
    <ul className="board" aria-label={state ? 'Each wrong rule, and who has dropped it' : 'Wrong rules found the first time'}>
      {first.map((s) => {
        const g = state ? s.names.filter((n) => state(n, s.id) === 'gone').length : 0
        return <li key={s.id}><h3>{MIS_BY_ID[s.id].short}{state && <span>{g} of {s.names.length} gone</span>}</h3>
          <div>{s.names.map((n) => { const st = state?.(n, s.id); return <span key={n} className={`chit ${st ?? ''}`}><Hand name={n}>{n}</Hand>{state && <em>{st === 'gone' ? 'gone' : st === 'still' ? 'still there' : 'not checked'}</em>}</span> })}</div></li>
      })}
    </ul>
  )
}
