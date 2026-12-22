import { useEffect, useMemo, useRef, useState } from 'react'
import { run, type Snapshot, type SnapVal } from '../engine/interp'
import { MACHINES, machineOutput, normOutput, editDistance, type Machine } from '../engine/diagnose'
import { MIS_BY_ID } from '../engine/misconceptions'
import { useData } from '../store'
import { canon, letterMap } from './Replay'
import evalData from '../data/eval.json'

const PROGRAMS = [
  { name: 'Two names, one list', code: `a = [1, 2]\nb = a\nb.append(3)\nprint(a)`, tries: ['[1, 2]', '[1, 2, 3]'] },
  { name: 'Adding up a range', code: `total = 0\nfor i in range(1, 4):\n    total = total + i\nprint(total)`, tries: ['6', '10'] },
  { name: 'A function that returns', code: `def double(n):\n    return n * 2\nx = double(4)\nprint(x + 1)`, tries: ['9', '8\n9'] },
]

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const nameOf = (m: Machine) => m.map((id) => MIS_BY_ID[id].short).join(' + ')

interface Group { key: string; out: string; machines: Machine[]; python: boolean }

function groupsFor(code: string): Group[] {
  const map = new Map<string, Group>()
  for (const m of MACHINES) {
    const o = machineOutput(code, m)
    const k = o.join('\n')
    if (!map.has(k)) map.set(k, { key: k, out: k.replace(/^FOREVER$/m, '(runs forever)').replace(/^ERROR$/m, '(error)'), machines: [], python: false })
    const g = map.get(k)!
    g.machines.push(m)
    if (m.length === 0) g.python = true
  }
  return [...map.values()].sort((a, b) => Number(b.python) - Number(a.python) || b.machines.length - a.machines.length)
}

function fmt(v: SnapVal, s: Snapshot): string {
  if (v.t === 'prim' || v.t === 'link') return v.text
  const h = s.heap.find((x) => x.id === v.id)
  return `[${h ? h.items.map((i) => fmt(i, s)).join(', ') : ''}]`
}
const simplest = (g: Group) => [...g.machines].sort((a, b) => a.length - b.length)[0]

type Verdict = { kind: 'python' | 'match' | 'none'; machine: Machine; group?: Group; closest?: Group }

export function Home() {
  const data = useData()
  const [pi, setPi] = useState(0)
  const P = PROGRAMS[pi]
  const groups = useMemo(() => groupsFor(P.code), [P.code])
  const [guess, setGuess] = useState('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [step, setStep] = useState(-1)
  const [hover, setHover] = useState<number | null>(null)
  const timer = useRef<number | null>(null)

  const mind = useMemo(() => verdict?.machine ?? [], [verdict])
  const py = useMemo(() => run(P.code, { trace: true }), [P.code])
  const hd = useMemo(() => run(P.code, { trace: true, mind }), [P.code, mind])
  const total = Math.max(py.trace.length, hd.trace.length)
  const diverge = useMemo(() => {
    if (!verdict) return -1
    const lp = letterMap(py.trace), lh = letterMap(hd.trace)
    for (let i = 0; i < total; i++) if (canon(py.trace[i], lp) !== canon(hd.trace[i], lh)) return i
    return -1
  }, [py, hd, total, verdict])
  const splitLine = diverge > 0 ? (hd.trace[diverge - 1]?.line || py.trace[diverge - 1]?.line || 0) : 0

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  useEffect(() => {
    if (step < 0 || step >= total - 1) return
    const wait = step === diverge ? 1300 : 560
    timer.current = window.setTimeout(() => setStep((s) => s + 1), wait)
    return () => { if (timer.current) window.clearTimeout(timer.current) }
  }, [step, total, diverge])

  const reset = (i: number) => { setPi(i); setGuess(''); setVerdict(null); setStep(-1) }

  const submit = (text = guess) => {
    if (!text.trim()) return
    setGuess(text)
    const ans = normOutput(text.split('\n'))
    const g = groups.find((x) => x.key === ans.join('\n'))
    let v: Verdict
    if (g?.python) {
      const other = groups.find((x) => !x.python)
      v = { kind: 'python', machine: other ? simplest(other) : [], group: g }
    } else if (g) {
      v = { kind: 'match', machine: simplest(g), group: g }
    } else {
      const closest = [...groups].sort((a, b) => editDistance(ans, a.key.split('\n')) - editDistance(ans, b.key.split('\n')))[0]
      v = { kind: 'none', machine: closest.python ? [] : simplest(closest), closest }
    }
    setVerdict(v)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setStep(reduce ? Number.MAX_SAFE_INTEGER : 0)
  }

  const running = verdict !== null
  const at = (t: Snapshot[]) => t[Math.min(Math.max(step, 0), t.length - 1)]
  const sp = running ? at(py.trace) : undefined
  const sh = running ? at(hd.trace) : undefined
  const finished = running && step >= total - 1
  const showSplit = running && diverge >= 0 && step >= diverge

  const e = evalData as { adaptive: { recall: number; precision: number }[]; random: { recall: number }[]; maxQuestions: number }
  const ad = e.adaptive[e.maxQuestions - 1], rnd = e.random[e.maxQuestions - 1]
  const youKey = verdict?.group?.key
  const pyGroup = groups.find((g) => g.python)!

  const codeLines = (marks: boolean, activeLine = 0) => (
    <div className="term-code" role="presentation">
      {P.code.split('\n').map((l, i) => (
        <div key={i} className={`term-line ${activeLine === i + 1 || hover === i + 1 ? 'on' : ''} ${marks && showSplit && splitLine === i + 1 ? 'is-split' : ''}`}
          onMouseEnter={() => setHover(i + 1)} onMouseLeave={() => setHover(null)}>
          <span className="ln">{i + 1}</span><span className="tx">{l || ' '}</span>
        </div>
      ))}
    </div>
  )

  const term = (tone: 'py' | 'head', snap: Snapshot | undefined, r: typeof py, other: Snapshot | undefined) => {
    const active = snap && snap.line > 0 && !finished ? snap.line : 0
    const vars = snap?.frames.find((f) => f.name === 'global')?.vars ?? []
    const oVars = other?.frames.find((f) => f.name === 'global')?.vars ?? []
    const outText = finished ? [...r.out, ...(r.error ? ['(error)'] : []), ...(r.timedOut ? ['(runs forever)'] : [])].join('\n') : (snap?.out.join('\n') ?? '')
    return (
      <>
        {codeLines(true, active)}
        <div className="term-vars" aria-label="Variables">
          {snap && vars.map((x) => {
            const o = oVars.find((y) => y.name === x.name)
            const mine = fmt(x.val, snap)
            const diff = tone === 'head' && showSplit && (!o || !other || fmt(o.val, other) !== mine)
            return <div key={x.name} className={diff ? 'diff' : ''}><span className="k">{x.name}</span><span>{mine}</span></div>
          })}
        </div>
        <div className="term-out">
          <span>Prints</span>
          <pre>{outText || ' '}</pre>
        </div>
      </>
    )
  }

  return (
    <div className="home">
      <section className="hx" aria-labelledby="hx-t">
        <h1 id="hx-t" className="hx-title">A wrong answer<br /><span className={`dim ${running ? 'lit' : ''}`}>is a program too.</span></h1>

        <div className="hx-left">
          <p className="hx-lede">
            Type what you think this prints. We run it on real Python and on <b>210 broken Pythons</b>, each built from a misconception
            found in studies of beginners, and show you the line where yours splits off.
          </p>
          <form className="hx-guess" onSubmit={(ev) => { ev.preventDefault(); submit() }}>
            <label htmlFor="hx-in">What does this program print?</label>
            <textarea id="hx-in" rows={Math.max(1, guess.split('\n').length)} value={guess} spellCheck={false} placeholder="type your guess"
              onChange={(ev) => { setGuess(ev.target.value); if (verdict) { setVerdict(null); setStep(-1) } }}
              onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); submit() } }} />
            <div className="hx-row">
              <button className="btn btn-ink" type="submit" disabled={!guess.trim()}>Run both</button>
              <span className="hx-try">or try {P.tries.map((t) => <button type="button" key={t} onClick={() => submit(t)}>{t.replace('\n', ' ⏎ ')}</button>)}</span>
            </div>
          </form>

          <div className="hx-verdict" aria-live="polite">
            {verdict?.kind === 'python' && finished && (<>
              <p className="big py">✓ You're running real Python.</p>
              <p>Plenty of beginners aren't. On the right is a Python where {lc(nameOf(verdict.machine))}. It prints something else.</p>
            </>)}
            {verdict?.kind === 'match' && finished && (<>
              <p className="big head">≠ You're running a Python where {lc(nameOf(verdict.machine))}.</p>
              <p>{MIS_BY_ID[verdict.machine[0]].truth}</p>
              <p className="fine">{verdict.group!.machines.length} of 211 machines print exactly what you wrote. <a href="#/practice">Find all of yours in 15 questions →</a></p>
            </>)}
            {verdict?.kind === 'none' && finished && (<>
              <p className="big">No single wrong rule prints exactly that.</p>
              <p>A slip counts as a slip, not a belief. {verdict.closest!.python ? 'Your answer is closest to real Python.' : <>The closest wrong Python is the one where {lc(nameOf(verdict.machine))}, shown on the right.</>}</p>
            </>)}
            {running && !finished && <p className="fine">Running both machines, one line at a time…</p>}
          </div>

          <div className="hx-progs" role="group" aria-label="Choose a program">
            <span>Program</span>
            {PROGRAMS.map((p, i) => <button key={p.name} className={i === pi ? 'on' : ''} aria-pressed={i === pi} onClick={() => reset(i)}>{p.name}</button>)}
          </div>
        </div>

        <div className="hx-stage">
          <div className="term term-py">
            <div className="term-h"><i aria-hidden="true" />Python<small>{running ? `step ${Math.min(step, total - 1) + 1} of ${total}` : 'real'}</small></div>
            {running ? term('py', sp, py, sh) : (<>{codeLines(false)}<div className="term-vars" /><div className="term-out"><span>Prints</span><pre>?</pre></div></>)}
          </div>
          <div className="term term-head">
            <div className="term-h"><i aria-hidden="true" />{verdict?.kind === 'python' ? 'A wrong Python' : 'Your Python'}<small>{running ? (mind.length ? nameOf(mind) : 'no wrong rule') : 'waiting'}</small></div>
            {running ? term('head', sh, hd, sp) : (<>{codeLines(false)}<p className="term-wait">Waiting for your guess. This side will run the Python that prints it.</p></>)}
          </div>
        </div>
      </section>

      <section className="scene" aria-labelledby="sc-t">
        <h2 id="sc-t" className="scene-t">211 Pythons ran this program.</h2>
        <p className="scene-p">
          Each square is one interpreter: real Python, the 20 single misconceptions, and every pair of them. On “{P.name.toLowerCase()}” they print
          only <b>{groups.length} different things</b>, so one answer rules out most suspects. The diagnosis keeps asking whichever question splits the
          remaining suspects best, and stops when it's sure.
        </p>
        <div className="field">
          {groups.slice(0, 7).map((g) => {
            const singles = g.machines.filter((m) => m.length === 1)
            const label = g.python ? 'Real Python, plus every machine whose wrong rule never fires here'
              : singles.length ? singles.slice(0, 2).map((m) => MIS_BY_ID[m[0]].short).join(' · ') + (singles.length > 2 ? ` · ${singles.length - 2} more` : '')
              : 'only when two beliefs act together'
            const you = youKey === g.key && !g.python
            return (
              <div key={g.key} className={`fgroup ${g.python ? 'py' : ''} ${you ? 'you' : ''}`}>
                <div className="fo">{g.out || '(prints nothing)'}{youKey === g.key ? '   ← you' : ''}<small>{label}</small></div>
                <div className="fdots" role="img" aria-label={`${g.machines.length} machines`}>{g.machines.map((m) => <i key={m.join('+') || 'py'} title={nameOf(m) || 'Python'} />)}</div>
              </div>
            )
          })}
          {groups.length > 7 && <p className="fine">and {groups.length - 7} rarer outputs.</p>}
          {!youKey && <p className="fine">{pyGroup.machines.length} machines agree with Python here. Type a guess above to see where yours lands.</p>}
        </div>
      </section>

      <section className="loop" aria-labelledby="lp-t">
        <h2 id="lp-t" className="scene-t">Then do it for a whole class, without a single account.</h2>
        <ol>
          <li><span className="n">01</span><b>Make a class</b>Copy its join link. The class lives inside the link, so there's nothing to host.</li>
          <li><span className="n">02</span><b>Students answer</b>Up to 15 tracing questions, each chosen to tell the remaining suspects apart. About ten minutes.</li>
          <li><span className="n">03</span><b>Results come back</b>As a short code or a file. Paste them in for a heatmap, a reteach list and a printable report per student.</li>
          <li><span className="n">04</span><b>Reteach with a replay</b>Real Python and the student's version step through one program and stop where they disagree.</li>
        </ol>
      </section>

      <section className="proof" aria-label="Evaluation on simulated students">
        <div className="stat"><span className="stat-n">20</span><span className="stat-k">misconceptions, each a runnable interpreter, each from a published study</span></div>
        <div className="stat"><span className="stat-n">{Math.round(ad.precision * 100)}%</span><span className="stat-k">of flagged beliefs were really held, across 400 simulated students</span></div>
        <div className="stat"><span className="stat-n">{Math.round(ad.recall * 100)}%<small> vs {Math.round(rnd.recall * 100)}%</small></span><span className="stat-k">of held beliefs found in {e.maxQuestions} questions, adaptive vs random order (simulated students)</span></div>
        <div className="stat"><span className="stat-n">0</span><span className="stat-k">bytes sent to a server. It runs and stores everything in the browser.</span></div>
      </section>

      <section className="cta">
        <h2 className="scene-t">Find the rule before it turns into “I'm not a programming person.”</h2>
        <div className="cta-actions">
          <a className="btn btn-ink lg" href="#/practice">Start practising</a>
          <a className="btn lg" href="#/teach">Set up a class</a>
        </div>
      </section>
      <p className="home-more">
        {(data.sessions.length > 0 || data.classes.length > 0) && <>Welcome back: {data.classes.length > 0 && <a href="#/teach">{data.classes.length} class{data.classes.length > 1 ? 'es' : ''}</a>}{data.classes.length > 0 && data.sessions.length > 0 && ', '}{data.sessions.length > 0 && <a href="#/me">{data.sessions.length} saved session{data.sessions.length > 1 ? 's' : ''}</a>}. </>}
        <a href="#/method">How we tested it</a> · <a href="#/beliefs">The 20 beliefs</a> · <a href="#/replay">Replay</a>
      </p>
    </div>
  )
}
