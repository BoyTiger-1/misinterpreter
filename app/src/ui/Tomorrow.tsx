import { useMemo, useState } from 'react'
import { LESSON_MINUTES, lessonIcs, lessonItems, lessonSteps, longDay, seatPairs, sortPile, type DeskClass, type Plan } from '../desk/pile'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { printed } from '../engine/session'
import { download, poolOf, useData } from '../store'
import { Code } from './Code'
import { splitInfo } from './Machines'
import { cleanName, Pile, Hand, Icon, isSample, patchClass, plural, useRows } from './kit'
import { planFor } from './Stacks'
import type { ReplayTarget } from '../App'

const clock = (t: string, add = 0) => { const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h || 0, (m || 0) + add).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }

// From a stack to a lesson: what to put on the board, who sits together, what to print.
export function Tomorrow({ classId, openReplay }: { classId: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId) as DeskClass
  const rows = useRows(c)
  const pile = useMemo(() => sortPile(rows), [rows])
  const [want, setWant] = useState({ plan: true, sheet: true, exit: true })
  const pool = useMemo(() => poolOf(c), [c.bankIds, c.custom]) // eslint-disable-line react-hooks/exhaustive-deps
  const plan = c.plan
  const pairs = useMemo(() => (plan ? seatPairs(rows, plan.rule) : []), [rows, plan?.rule]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!pile.stacks.length) return <div className="blank"><div><h1 className="h1">{rows.length ? 'Nothing needs reteaching.' : 'No work to plan from yet.'}</h1><p className="lead">{rows.length ? 'No student reached 50% on any wrong rule. Carry on with your next topic.' : 'Collect the work first. The lesson is built from what students wrote.'}</p><a className="btn main" href={`#/class/${classId}/${rows.length ? 'marks' : 'collect'}`}>{rows.length ? 'Open the mark book' : 'Collect the work'}</a></div></div>
  if (!plan) return (
    <div className="choose">
      <h1 className="h1">What will you teach tomorrow?</h1>
      <p className="lead">Pick one stack. One wrong rule per lesson is enough.</p>
      <ul className="choose-list">{pile.stacks.map((s) => <li key={s.id}><button onClick={() => planFor(c, s.id)}><Pile n={s.students.length} /><b>{MIS_BY_ID[s.id].short}</b><span>{plural(s.students.length, 'student')}</span></button></li>)}</ul>
    </div>
  )
  const m = MIS_BY_ID[plan.rule]
  const L = lessonItems(plan.rule, pool)!
  const steps = lessonSteps(plan.minutes)
  const set = (p: Partial<Plan>) => patchClass(c.id, { plan: { ...plan, ...p } })
  const holders = rows.filter((r) => r.sum.likely.includes(plan.rule))
  const out = { py: printed(L.example.code), wrong: printed(L.example.code, [m.id]) }
  const line = splitInfo(L.example.code, [m.id]).splitLine
  function calendar() {
    const body = [`Wrong rule: ${m.belief}`, `Python: ${m.truth}`, ...steps.map((s) => `${s.minutes} min: ${s.name}`), plan!.notes].filter(Boolean).join('\n')
    download(`lesson-${plan!.date}.ics`, lessonIcs({ uid: `${c.id}-${plan!.rule}`, title: `Reteach: ${m.short} (${cleanName(c)})`, body, date: plan!.date, time: plan!.time, minutes: plan!.minutes }), 'text/calendar')
  }
  const picked = Object.values(want).some(Boolean)
  const count = holders.length
  return (
    <div className="tom">
      <div className="tom-top no-print">
        <div>
          <p className="tom-day">{longDay(plan.date)}, {clock(plan.time)}</p>
          <h1 className="h1 huge">{m.short}</h1>
          <p className="lead">{count} of {rows.length} students in {cleanName(c)}{isSample(c) && ' (made up)'} {count === 1 ? 'thinks' : 'think'} this. Python disagrees.</p>
        </div>
        <form className="sheet tom-set" onSubmit={(e) => e.preventDefault()}>
          <label className="field" htmlFor="t-rule">Teach<select id="t-rule" value={plan.rule} onChange={(e) => set({ rule: e.target.value as MisId, taughtAt: undefined })}>{pile.stacks.map((s) => <option key={s.id} value={s.id}>{MIS_BY_ID[s.id].short} ({s.students.length})</option>)}{!holders.length && <option value={plan.rule}>{m.short} (0)</option>}</select></label>
          <div className="trio">
            <label className="field" htmlFor="t-date">Date<input id="t-date" type="date" value={plan.date} onChange={(e) => e.target.value && set({ date: e.target.value })} /></label>
            <label className="field" htmlFor="t-time">Starts<input id="t-time" type="time" value={plan.time} onChange={(e) => e.target.value && set({ time: e.target.value })} /></label>
            <label className="field" htmlFor="t-min">For<select id="t-min" value={plan.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>{LESSON_MINUTES.map((n) => <option key={n} value={n}>{n} min</option>)}</select></label>
          </div>
        </form>
      </div>

      <div className="ruler no-print" role="img" aria-label={steps.map((s) => `${s.name}, ${s.minutes} minutes`).join('; ')}>
        {steps.map((s) => <div key={s.key} style={{ flexGrow: s.minutes }}><b>{s.name}</b><span>{clock(plan.time, s.from)}, {s.minutes} min</span></div>)}
        <i style={{ backgroundSize: `${100 / plan.minutes}% 100%` }} />
      </div>
      <ol className="steps no-print">
        <li className="sheet"><h2 className="h3">Predict</h2><p>Put this on the board. Everyone writes what it prints before anyone runs it.</p><Code code={L.example.code} compact /></li>
        <li className="sheet"><h2 className="h3">Run both</h2>
          <div className="two-outs"><div><span className="k">Some will say</span><pre className="wrote hand-a">{out.wrong}</pre></div><div><span className="k">Python prints</span><pre className="redpen">{out.py}</pre></div></div>
          <p>{line ? <>Stop at <b>line {line}</b>. That is where the two part ways. </> : null}{m.truth}</p>
          <button className="btn" onClick={() => openReplay({ code: L.example.code, machine: [m.id], title: L.example.title })}>Show it line by line</button></li>
        <li className="sheet"><h2 className="h3">Talk in pairs</h2><p>{L.pairs ? `Try “${L.pairs.title}” together.` : 'Explain the program on the board to each other, line by line.'} Each pair has one student who does not show this rule.</p>
          <ul className="pairs">{pairs.map((p) => <li key={p.holder}><Hand name={p.holder}>{p.holder}</Hand><span>with</span>{p.partner ? <Hand name={p.partner}>{p.partner}</Hand> : <em>you</em>}</li>)}</ul></li>
        <li className="sheet"><h2 className="h3">Exit slip</h2><p>One question on the way out. If they still hold the rule, they will write:</p>
          <p className="k">{L.exit!.title}</p><pre className="wrote hand-a">{printed(L.exit!.code, [m.id])}</pre><p>Python prints:</p><pre className="redpen">{printed(L.exit!.code)}</pre></li>
      </ol>

      <section className="tom-print no-print">
        <div className="tom-actions">
          <h2 className="h2">Print it</h2>
          {([['plan', 'Lesson plan', 'one page, for you'], ['sheet', 'Practice sheet', 'one page, copy for the class'], ['exit', 'Exit slips', `${plural(rows.length, 'slip')} with names, four to a page`]] as const).map(([k, t, n]) => (
            <label key={k} className="tickbox"><input type="checkbox" checked={want[k]} onChange={(e) => setWant({ ...want, [k]: e.target.checked })} /><span><b>{t}</b> {n}</span></label>))}
          <button className="btn main" onClick={() => window.print()} disabled={!picked}><Icon n="print" />Print</button>
          <button className="btn" onClick={calendar}><Icon n="cal" />Add to calendar</button>
          <a className="btn" href={`#/handout/${m.id}/${c.id}`}>Full handout with answer key</a>
        </div>
        <div className="tom-notes">
          <label className="field" htmlFor="t-notes">Your notes (they print on the plan)<textarea id="t-notes" rows={4} value={plan.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
          <p className="fine">The minutes are a suggested split. Seating puts each student next to someone who does not show this rule, starting with those who already got a question right that it gets wrong.</p>
          <div className="done-box">
            {plan.taughtAt ? <><p><b>Taught.</b> Give it a few days, then check again.</p><div className="row"><a className="btn main" href={`#/class/${c.id}/check`}>Check again</a><button className="btn quiet" onClick={() => set({ taughtAt: undefined })}>Undo</button></div></>
              : <><p>Taught it? Tick it off and the desk will remind you to check again.</p><button className="btn main" onClick={() => set({ taughtAt: Date.now() })}><Icon n="check" />Mark as taught</button></>}
          </div>
        </div>
      </section>

      <div className="print-only">
        {want.plan && (
          <article className="print-page plan-page">
            <header><h1>{m.short}</h1><p>{cleanName(c)}{isSample(c) && ' (made-up students)'}<br />{longDay(plan.date)}, {clock(plan.time)}, {plan.minutes} minutes</p></header>
            <p><b>What {count} of {rows.length} students think:</b> {m.belief}</p><p><b>What Python does:</b> {m.truth}</p>
            {steps.map((s) => (
              <section key={s.key}><h2>{clock(plan.time, s.from)} {s.name} <small>{s.minutes} min</small></h2>
                {s.key === 'predict' && <><p>On the board. Everyone predicts first.</p><Code code={L.example.code} compact /></>}
                {s.key === 'run' && <p>Python prints <code>{out.py.replace(/\n/g, ' / ')}</code>. Some will say <code>{out.wrong.replace(/\n/g, ' / ')}</code>. {line ? `They part ways at line ${line}.` : ''}</p>}
                {s.key === 'pairs' && <><p>{L.pairs ? `Question: ${L.pairs.title}, on the practice sheet.` : 'Explain the program on the board to each other, line by line.'}</p><p>{pairs.map((p) => `${p.holder} with ${p.partner ?? 'you'}`).join('; ')}</p></>}
                {s.key === 'exit' && <p>“{L.exit!.title}” Python prints <code>{printed(L.exit!.code).replace(/\n/g, ' / ')}</code>. A student still using the rule writes <code>{printed(L.exit!.code, [m.id]).replace(/\n/g, ' / ')}</code>.</p>}
              </section>))}
            {plan.notes && <section><h2>Notes</h2><p style={{ whiteSpace: 'pre-wrap' }}>{plan.notes}</p></section>}
          </article>
        )}
        {want.sheet && (
          <article className="print-page ws"><header><p>Name</p><p>Date</p></header><h2>What does each program print?</h2>
            <ol>{[L.example, L.pairs].filter((x) => !!x).map((it) => <li key={it.id}><Code code={it.code} compact /><div className="ws-lines"><i /><i /></div></li>)}</ol>
            <p><b>Now run it. What did Python do that you did not expect?</b></p><div className="ws-lines wide"><i /><i /><i /></div></article>
        )}
        {want.exit && <div className="exits">{rows.map((r) => <article key={r.st.id} className="exit"><p className="exit-name">{r.st.name}</p><p>What does this print?</p><Code code={L.exit!.code} compact /><div className="ws-lines"><i /><i /></div></article>)}</div>}
      </div>
    </div>
  )
}

