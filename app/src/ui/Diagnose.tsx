import { useMemo, useState } from 'react'
import { Code } from './Code'
import { Belief, explainers, itemTable, pickNext, normOutput, editDistance, machineOutput, MAX_QUESTIONS, MIN_QUESTIONS, STOP_EIG, type Machine } from '../engine/diagnose'
import { ITEM_BY_ID, ITEMS, type Item } from '../engine/items'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { PERSONAS, personaAnswer } from './personas'
import { ConceptMap } from './ConceptMap'
import type { ReplayTarget } from '../App'

export interface Turn {
  itemId: string
  answer: string
  correct: boolean
  pythonOut: string[]
  exactMachines: Machine[] // wrong machines that print exactly the answer
  eig: number
}
export interface Session {
  belief: Belief
  history: Turn[]
  currentId: string | null
  currentEig: number
  finished: boolean
  feedback: Turn | null
}

export function newSession(): Session {
  const belief = new Belief()
  const first = pickNext(belief, new Set())!
  return { belief, history: [], currentId: first.item.id, currentEig: first.eig, finished: false, feedback: null }
}

const pct = (p: number) => (p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`)

export function Diagnose({ session, setSession, openReplay }: { session: Session; setSession: (s: Session) => void; openReplay: (t: ReplayTarget) => void }) {
  const [draft, setDraft] = useState('')
  const [personaId, setPersonaId] = useState('maya')
  const [showEngine, setShowEngine] = useState(true)
  const persona = PERSONAS.find((p) => p.id === personaId)!
  const item = session.currentId ? ITEM_BY_ID[session.currentId] : null
  const marg = useMemo(() => session.belief.marginals(), [session.belief])
  const pNone = useMemo(() => session.belief.pNone(), [session.belief])

  function submit(answerText: string, s: Session = session): Session {
    if (!s.currentId) return s
    const it = ITEM_BY_ID[s.currentId]
    const t = itemTable(it)
    const lines = answerText.split('\n')
    const belief = s.belief.clone()
    belief.update(t, lines)
    const pythonOut = machineOutput(it.code, [])
    const ans = normOutput(lines)
    const correct = editDistance(ans, pythonOut) === 0
    const all = correct ? [] : explainers(t, lines).filter((e) => e.exact && e.machine.length > 0).map((e) => e.machine)
    // keep only minimal explanations: drop a pair if one of its halves already explains the answer
    const exactMachines = all.filter((m) => !all.some((o) => o.length < m.length && o.every((id) => m.includes(id))))
    const turn: Turn = { itemId: it.id, answer: answerText, correct, pythonOut: personaAnswer(it.code, []).split('\n'), exactMachines, eig: s.currentEig }
    const history = [...s.history, turn]
    const asked = new Set(history.map((h) => h.itemId))
    const nxt = pickNext(belief, asked)
    const finished = !nxt || history.length >= MAX_QUESTIONS || (history.length >= MIN_QUESTIONS && nxt.eig < STOP_EIG)
    return { belief, history, currentId: finished ? null : nxt!.item.id, currentEig: nxt?.eig ?? 0, finished, feedback: turn }
  }

  function onSubmit() {
    if (!draft.trim()) return
    setSession(submit(draft))
    setDraft('')
  }
  function autoRun() {
    let s = newSession()
    while (!s.finished && s.currentId) s = submit(personaAnswer(ITEM_BY_ID[s.currentId].code, persona.mind), s)
    setSession({ ...s, feedback: null })
    setDraft('')
  }
  function restart() {
    setSession(newSession())
    setDraft('')
  }

  const ranked = [...MISCONCEPTIONS].sort((a, b) => marg[b.id] - marg[a.id])
  const n = session.history.length

  return (
    <div className="diag">
      <section className="diag-intro">
        <h1 className="display">What will this print?</h1>
        <p className="lede">
          Type what you think each program prints. Every answer is checked against Python and against 211 deliberately broken
          versions of Python, each one built from a misconception researchers have seen in real students. The broken version
          that prints exactly what you wrote is the one we think you are running in your head.
        </p>
        <div className="demo-bar">
          <span className="demo-label">Demo:</span>
          <select value={personaId} onChange={(e) => setPersonaId(e.target.value)} aria-label="Sample student">
            {PERSONAS.map((p) => <option key={p.id} value={p.id}>{p.name}, who {p.blurb}</option>)}
          </select>
          <button className="btn btn-ghost" disabled={!item} onClick={() => item && setDraft(personaAnswer(item.code, persona.mind))}>Answer this one as {persona.name}</button>
          <button className="btn btn-ghost" onClick={autoRun}>Run {persona.name}'s whole session</button>
          <label className="toggle"><input type="checkbox" checked={showEngine} onChange={(e) => setShowEngine(e.target.checked)} /> show the engine</label>
        </div>
      </section>

      {!session.finished && item && (
        <div className={`diag-grid ${showEngine ? '' : 'solo'}`}>
          <section className="qcard" aria-live="polite">
            {session.feedback && <Feedback turn={session.feedback} />}
            <div className="qhead">
              <span className="qnum">Question {n + 1}</span>
              <span className="qtitle">{item.title}</span>
              <span className="qmeta">at most {MAX_QUESTIONS}</span>
            </div>
            <Code code={item.code} />
            <label className="answer-label" htmlFor="answer">What does it print? One line per line of output.</label>
            <textarea
              id="answer"
              className="answer"
              rows={Math.max(3, draft.split('\n').length + 1)}
              value={draft}
              spellCheck={false}
              placeholder="e.g.  [1, 2, 3]"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onSubmit() }}
            />
            <div className="qactions">
              <button className="btn btn-ink" onClick={onSubmit} disabled={!draft.trim()}>Check my answer</button>
              <span className="kbd-hint">or ⌘/Ctrl + Enter</span>
              {n >= 3 && <button className="btn btn-ghost right" onClick={() => setSession({ ...session, finished: true, currentId: null })}>Stop and show my report</button>}
            </div>
          </section>

          {showEngine && (
            <aside className="engine">
              <h2 className="engine-title">What the engine believes so far</h2>
              <p className="engine-note">
                Probability that the student holds each belief, after {n} answer{n === 1 ? '' : 's'}. This question was picked because the suspects
                disagree about its output: it should tell us <b>{session.currentEig.toFixed(2)} bits</b>.
              </p>
              <div className="bar-row none">
                <span className="bar-name">No misconception at all</span>
                <span className="bar-track"><span className="bar-fill fill-py" style={{ width: `${pNone * 100}%` }} /></span>
                <span className="bar-val">{pct(pNone)}</span>
              </div>
              {ranked.slice(0, 9).map((m) => (
                <div className="bar-row" key={m.id}>
                  <span className="bar-name" title={m.belief}>{m.short}</span>
                  <span className="bar-track"><span className={`bar-fill ${marg[m.id] >= 0.5 ? 'fill-head' : 'fill-muted'}`} style={{ width: `${marg[m.id] * 100}%` }} /></span>
                  <span className="bar-val">{pct(marg[m.id])}</span>
                </div>
              ))}
              <p className="engine-foot">{MISCONCEPTIONS.length - 9} more beliefs below 1 in {Math.round(1 / Math.max(marg[ranked[9].id], 0.001))}.</p>
            </aside>
          )}
        </div>
      )}

      {session.finished && <Report session={session} openReplay={openReplay} restart={restart} />}
    </div>
  )
}

function Feedback({ turn }: { turn: Turn }) {
  const it = ITEM_BY_ID[turn.itemId]
  return (
    <div className={`feedback ${turn.correct ? 'ok' : 'miss'}`}>
      <div className="fb-head">
        <b>Last question, “{it.title}”:</b> {turn.correct ? 'you matched Python exactly.' : turn.exactMachines.length ? 'not what Python prints, but it is exactly what a specific wrong rule prints.' : 'not what Python prints, and no single wrong rule explains it (could be a slip).'}
      </div>
      {!turn.correct && (
        <div className="fb-cols">
          <div><span className="fb-k">You wrote</span><pre className="out out-head">{turn.answer}</pre></div>
          <div><span className="fb-k">Python prints</span><pre className="out out-py">{turn.pythonOut.join('\n')}</pre></div>
          {turn.exactMachines.length > 0 && (
            <div className="fb-why"><span className="fb-k">Printed exactly by</span>
              <ul>{turn.exactMachines.slice(0, 3).map((m) => <li key={m.join()}>{m.map((id) => MIS_BY_ID[id].short).join(' + ')}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Report({ session, openReplay, restart }: { session: Session; openReplay: (t: ReplayTarget) => void; restart: () => void }) {
  const marg = session.belief.marginals()
  const likely = MISCONCEPTIONS.filter((m) => marg[m.id] >= 0.5).sort((a, b) => marg[b.id] - marg[a.id])
  const possible = MISCONCEPTIONS.filter((m) => marg[m.id] >= 0.25 && marg[m.id] < 0.5)
  const right = session.history.filter((h) => h.correct).length
  const unexplained = session.history.filter((h) => !h.correct && h.exactMachines.length === 0)

  function evidenceFor(id: MisId) {
    // the answer counts as evidence only if no explanation without this belief exists
    return session.history.filter((h) => h.exactMachines.length > 0 && h.exactMachines.every((m) => m.includes(id)))
  }
  function evidenceAgainst(id: MisId) {
    return session.history.filter((h) => h.correct && machineOutput(ITEM_BY_ID[h.itemId].code, [id]).join('\n') !== machineOutput(ITEM_BY_ID[h.itemId].code, []).join('\n'))
  }
  function replayFor(id: MisId): ReplayTarget {
    const ev = evidenceFor(id)[0]
    if (ev) {
      const it = ITEM_BY_ID[ev.itemId]
      const m = ev.exactMachines.find((x) => x.length === 1 && x[0] === id) ?? [id]
      return { code: it.code, machine: m, title: it.title, answer: ev.answer }
    }
    const it: Item = ITEMS.find((i) => machineOutput(i.code, [id]).join('\n') !== machineOutput(i.code, []).join('\n'))!
    return { code: it.code, machine: [id], title: it.title }
  }

  return (
    <section className="report">
      <div className="report-head">
        <div>
          <p className="eyebrow">Report after {session.history.length} questions</p>
          <h2 className="display-2">{likely.length === 0 ? 'No wrong rule stood out.' : likely.length === 1 ? 'One wrong rule explains your answers.' : `${likely.length} wrong rules explain your answers.`}</h2>
          <p className="lede">
            {right} of {session.history.length} matched Python. {unexplained.length > 0 && `${unexplained.length} wrong answer${unexplained.length > 1 ? 's' : ''} fit no rule in the catalogue, which usually means a slip; those do not count against you.`}
          </p>
        </div>
        <button className="btn btn-ink" onClick={restart}>Start again</button>
      </div>

      <div className="report-grid">
        <div className="findings">
          {likely.map((m) => {
            const ev = evidenceFor(m.id)
            const against = evidenceAgainst(m.id)
            return (
              <article className="finding" key={m.id}>
                <div className="finding-top">
                  <span className="finding-concept">{m.concept}</span>
                  <span className="finding-p">{pct(marg[m.id])} sure</span>
                </div>
                <h3 className="finding-name">{m.short}</h3>
                <div className="belief-pair">
                  <p><span className="bp-k head">In your head</span>{m.belief}</p>
                  <p><span className="bp-k py">In Python</span>{m.truth}</p>
                </div>
                <p className="finding-ev">
                  Evidence: this rule reproduces your exact answer on {ev.length} question{ev.length === 1 ? '' : 's'}
                  {ev.length > 0 && <> ({ev.map((e) => `“${ITEM_BY_ID[e.itemId].title}”`).join(', ')})</>}
                  {against.length > 0 && <>; on {against.length} other{against.length === 1 ? '' : 's'} you got it right, so you don't apply it every time</>}.
                </p>
                <button className="btn btn-head" onClick={() => openReplay(replayFor(m.id))}>Watch both machines run it →</button>
              </article>
            )
          })}
          {possible.length > 0 && (
            <div className="possible">
              <h4>Worth a second look</h4>
              {possible.map((m) => (
                <p key={m.id}><b>{m.short}</b> ({pct(marg[m.id])}). <button className="link" onClick={() => openReplay(replayFor(m.id))}>replay</button></p>
              ))}
            </div>
          )}
          {likely.length === 0 && possible.length === 0 && (
            <p className="lede">Your answers fit real Python better than any broken version. Try the auditor to see what the questions were testing.</p>
          )}
        </div>
        <aside className="report-side">
          <h4 className="side-title">Where it sits in the course</h4>
          <ConceptMap marg={marg} />
          <h4 className="side-title">Every answer</h4>
          <ol className="history">
            {session.history.map((h) => (
              <li key={h.itemId} className={h.correct ? 'ok' : h.exactMachines.length ? 'miss' : 'slip'}>
                <span className="h-title">{ITEM_BY_ID[h.itemId].title}</span>
                <span className="h-verdict">{h.correct ? 'matches Python' : h.exactMachines.length ? h.exactMachines[0].map((id) => MIS_BY_ID[id].short).join(' + ') : 'no rule fits'}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  )
}
