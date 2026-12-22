import type { ReactNode } from 'react'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { evidenceAgainst, evidenceFor, exampleFor, summarize, type SessionState } from '../engine/session'
import { ConceptMap } from './ConceptMap'
import { SplitStatic } from './Machines'
import type { ReplayTarget } from '../App'

const pct = (p: number) => (p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`)

export function Report({ state, who, meta, actions, openReplay }: {
  state: SessionState; who?: string; meta?: string; actions?: ReactNode; openReplay: (t: ReplayTarget) => void
}) {
  const sum = summarize(state)
  const marg = sum.marginals
  const likely = sum.likely.map((id) => MIS_BY_ID[id])
  const possible = sum.possible.map((id) => MIS_BY_ID[id])

  function replayFor(id: MisId): ReplayTarget {
    const ev = evidenceFor(state, id)[0]
    if (ev) return { code: ev.item.code, machine: ev.exactMachines.find((x) => x.length === 1 && x[0] === id) ?? [id], title: ev.item.title, answer: ev.answer }
    const it = exampleFor(id, state.pool)!
    return { code: it.code, machine: [id], title: it.title }
  }
  const you = who ? `${who}'s` : 'your'
  const headline = likely.length === 0 ? 'No wrong rule stood out.' : likely.length === 1 ? `One wrong rule explains ${you} answers.` : `${likely.length} wrong rules explain ${you} answers.`

  return (
    <section className="report printable">
      <div className="report-head">
        <div>
          <p className="eyebrow">{meta ?? `Report after ${sum.total} questions`}</p>
          <h2 className="display-2">{headline}</h2>
          <p className="lede">
            {sum.correct} of {sum.total} answers matched Python.{' '}
            {sum.unexplained > 0 && `${sum.unexplained} wrong answer${sum.unexplained > 1 ? 's' : ''} fit no rule in the catalogue, which usually means a slip; those don't count against ${who ?? 'you'}.`}
          </p>
        </div>
        <div className="report-actions no-print">
          {actions}
          <button className="btn btn-ghost" onClick={() => window.print()}>Print / save PDF</button>
        </div>
      </div>

      <div className="report-grid">
        <div className="findings">
          {likely.map((m) => {
            const ev = evidenceFor(state, m.id)
            const against = evidenceAgainst(state, m.id)
            return (
              <article className="finding" key={m.id}>
                <div className="finding-top"><span className="finding-concept">{m.concept}</span><span className="finding-p">{pct(marg[m.id])} sure</span></div>
                <h3 className="finding-name">{m.short}</h3>
                <div className="belief-pair">
                  <p><span className="bp-k head">The wrong rule</span>{m.belief}</p>
                  <p><span className="bp-k py">What Python does</span>{m.truth}</p>
                </div>
                <p className="finding-ev">
                  Evidence: this rule reproduces the exact answer on {ev.length} question{ev.length === 1 ? '' : 's'}
                  {ev.length > 0 && <> ({ev.map((e) => `"${e.item.title}"`).join(', ')})</>}
                  {against.length > 0 && <>; on {against.length} other{against.length === 1 ? '' : 's'} the answer was right, so it isn't applied every time</>}.
                </p>
                {ev[0] && (
                  <SplitStatic code={ev[0].item.code} mind={ev[0].exactMachines.find((x) => x.length === 1 && x[0] === m.id) ?? [m.id]} wrote={ev[0].answer} rightLabel={who ? `${who}'s Python` : 'Your Python'} size="sm" />
                )}
                <div className="finding-actions no-print">
                  <button className="btn btn-head" onClick={() => openReplay(replayFor(m.id))}>Watch both machines run it →</button>
                  <a className="btn" href={`#/fix/${m.id}`}>Work on this rule</a>
                  <a className="btn" href={`#/handout/${m.id}`}>Reteach handout</a>
                </div>
              </article>
            )
          })}
          {possible.length > 0 && (
            <div className="possible">
              <h4>Worth a second look</h4>
              {possible.map((m) => (
                <p key={m.id}><b>{m.short}</b> ({pct(marg[m.id])}). <button className="link no-print" onClick={() => openReplay(replayFor(m.id))}>replay</button></p>
              ))}
            </div>
          )}
          {likely.length === 0 && possible.length === 0 && (
            <p className="lede">These answers fit real Python better than any broken version in the catalogue.</p>
          )}
        </div>
        <aside className="report-side">
          <h4 className="side-title">Where it sits in the course</h4>
          <ConceptMap marg={marg} />
          <h4 className="side-title">Every answer</h4>
          <ol className="history">
            {state.turns.map((h) => (
              <li key={h.item.id} className={h.correct ? 'ok' : h.exactMachines.length ? 'miss' : 'slip'}>
                <span className="h-title">{h.item.title}</span>
                <span className="h-verdict">{h.correct ? 'matches Python' : h.exactMachines.length ? h.exactMachines[0].map((id) => MIS_BY_ID[id].short).join(' + ') : 'no rule fits'}</span>
              </li>
            ))}
          </ol>
          <h4 className="side-title">All 20 beliefs</h4>
          <table className="mini-table">
            <tbody>
              {[...MISCONCEPTIONS].sort((a, b) => marg[b.id] - marg[a.id]).map((m) => (
                <tr key={m.id}><td>{m.short}</td><td className="num">{pct(marg[m.id])}</td></tr>
              ))}
            </tbody>
          </table>
        </aside>
      </div>
    </section>
  )
}
