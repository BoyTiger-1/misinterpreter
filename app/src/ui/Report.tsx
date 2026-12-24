import type { ReactNode } from 'react'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { evidenceAgainst, evidenceFor, exampleFor, summarize, type SessionState } from '../engine/session'
import { Hand, Icon, pct, plural, SlipCard } from './kit'
import type { ReplayTarget } from '../App'

// One student's work, marked: what the wrong answers have in common first, then every answer.
export function Report({ state, who, meta, actions, openReplay, classId }: {
  state: SessionState; who?: string; meta?: string; actions?: ReactNode; openReplay: (t: ReplayTarget) => void; classId?: string
}) {
  const sum = summarize(state)
  const marg = sum.marginals
  const replayFor = (id: MisId): ReplayTarget => {
    const ev = evidenceFor(state, id)[0]
    if (ev) return { code: ev.item.code, machine: ev.exactMachines.find((x) => x.length === 1 && x[0] === id) ?? [id], title: ev.item.title, answer: ev.answer }
    const it = exampleFor(id, state.pool)!
    return { code: it.code, machine: [id], title: it.title }
  }
  const n = sum.likely.length
  const headline = n === 0 ? 'No wrong rule stands out.' : n === 1 ? 'One wrong rule explains it.' : `${n} wrong rules explain it.`
  const name = who ?? 'You'
  const turns = [...state.turns].sort((a, b) => Number(a.correct) - Number(b.correct))
  const rightFrom = turns.findIndex((t) => t.correct)
  return (
    <article className="report">
      <header className="rep-top">
        <div className="rep-name">
          {who ? <h1><Hand name={who}>{who}</Hand></h1> : <h1 className="h1">Your answers, marked</h1>}
          <p>{meta}</p>
        </div>
        <p className="score"><b>{sum.correct}</b><span>of {sum.total} right</span></p>
        <div className="row no-print">{actions}<button className="btn" onClick={() => window.print()}><Icon n="print" />Print</button></div>
      </header>
      <section className="rep-why">
        <h2 className="h2">{headline}</h2>
        {n === 0 && <p>{sum.correct === sum.total ? 'Every answer matched Python.' : `${name === 'You' ? 'Your' : `${name}’s`} wrong answers do not follow any of the 20 rules closely enough. They look like slips.`}</p>}
        <div className="notes">
          {sum.likely.map((id) => {
            const m = MIS_BY_ID[id], ev = evidenceFor(state, id), against = evidenceAgainst(state, id)
            return (
              <div className="sticky" key={id}>
                <h3>{m.short}</h3>
                <p className="think">{m.belief}</p>
                <p><b>Python:</b> {m.truth}</p>
                <p className="fine">{pct(marg[id])} sure. {ev.length ? `This rule gives the exact answer written on ${plural(ev.length, 'question')}: ${ev.map((e) => e.item.title).join(', ')}.` : 'It fits the pattern of answers best, though no single answer proves it.'}{against.length > 0 && ` On ${plural(against.length, 'other question')} the answer was right anyway.`}</p>
                <div className="row no-print"><button className="btn" onClick={() => openReplay(replayFor(id))}>Watch it go wrong</button>{classId ? <a className="btn" href={`#/handout/${id}/${classId}`}>Handout</a> : <a className="btn main" href={`#/fix/${id}`}>Work on this rule</a>}</div>
              </div>
            )
          })}
          {sum.possible.length > 0 && <div className="sticky pale"><h3>Maybe</h3>{sum.possible.map((id) => <p key={id}>{MIS_BY_ID[id].short}, {pct(marg[id])} sure. <button className="link no-print" onClick={() => openReplay(replayFor(id))}>Watch it</button></p>)}</div>}
        </div>
        {sum.unexplained > 0 && <p className="fine">{plural(sum.unexplained, 'wrong answer')} fit no rule in the list, which usually means a slip.</p>}
      </section>
      <section className="rep-work" aria-label="Every answer">
        {turns.map((t, i) => <div key={t.item.id} className={i === rightFrom ? 'first-right' : ''}><SlipCard slip={{ studentId: '', name: who ?? 'You', turn: t }} showName={false} you={!who} />
          {!t.correct && <p className="margin">{t.exactMachines.length ? t.exactMachines[0].map((id) => MIS_BY_ID[id].short).join(' + ') : 'No rule fits. A slip?'}</p>}</div>)}
      </section>
      <details className="rep-all"><summary>How sure we are about all 20 rules</summary>
        <ul>{[...MISCONCEPTIONS].sort((a, b) => marg[b.id] - marg[a.id]).map((m) => <li key={m.id}><span>{m.short}</span><b>{pct(marg[m.id])}</b></li>)}</ul></details>
    </article>
  )
}
