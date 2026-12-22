import { useEffect, useMemo, useState } from 'react'
import { Code } from './Code'
import { run, type Snapshot, type SnapVal } from '../engine/interp'
import { ITEMS } from '../engine/items'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import type { ReplayTarget } from '../App'

const DEFAULT: ReplayTarget = { code: ITEMS.find((i) => i.id === 'r1')!.code, machine: ['ALIAS_COPIES'], title: 'Two names, one list' }

export function letterMap(trace: Snapshot[]) {
  const m = new Map<number, string>()
  for (const s of trace) {
    const visit = (v: SnapVal) => { if (v.t === 'ref' && !m.has(v.id)) m.set(v.id, String.fromCharCode(65 + (m.size % 26))) }
    s.frames.forEach((f) => f.vars.forEach((x) => visit(x.val)))
    s.heap.forEach((h) => h.items.forEach(visit))
  }
  return m
}
export function canon(s: Snapshot | undefined, letters: Map<number, string>): string {
  if (!s) return 'END'
  const val = (v: SnapVal): string => {
    if (v.t === 'prim') return v.text
    if (v.t === 'link') return v.text
    const h = s.heap.find((x) => x.id === v.id)
    return `${letters.get(v.id)}[${h ? h.items.map(val).join(',') : ''}]`
  }
  return [s.line, s.frames.map((f) => f.name + ':' + f.vars.map((x) => `${x.name}=${val(x.val)}`).sort().join(';')).join('|'), s.out.join('\n')].join('#')
}
// letters by order of first appearance are comparable across the two traces
// only when both machines allocate lists in the same order, which they do until they diverge.

export function Replay({ target, setTarget }: { target: ReplayTarget | null; setTarget: (t: ReplayTarget) => void }) {
  const t = target ?? DEFAULT
  const [code, setCode] = useState(t.code)
  const [machine, setMachine] = useState<MisId[]>(t.machine)
  const [editing, setEditing] = useState(false)
  useEffect(() => { setCode(t.code); setMachine(t.machine) }, [t])

  const py = useMemo(() => run(code, { trace: true }), [code])
  const head = useMemo(() => run(code, { trace: true, mind: machine }), [code, machine])
  const lp = useMemo(() => letterMap(py.trace), [py])
  const lh = useMemo(() => letterMap(head.trace), [head])
  const total = Math.max(py.trace.length, head.trace.length)
  const diverge = useMemo(() => {
    for (let i = 0; i < total; i++) if (canon(py.trace[i], lp) !== canon(head.trace[i], lh)) return i
    return -1
  }, [py, head, lp, lh, total])
  const [step, setStep] = useState(0)
  useEffect(() => { setStep(0) }, [code, machine])

  const sp = py.trace[Math.min(step, py.trace.length - 1)]
  const sh = head.trace[Math.min(step, head.trace.length - 1)]
  const names = machine.map((id) => MIS_BY_ID[id].short).join(' + ')
  const sameOut = py.out.join('\n') === head.out.join('\n') && py.error === head.error

  const setSlot = (i: number, v: string) => {
    const next = [...machine]
    if (v === '') next.splice(i, 1)
    else next[i] = v as MisId
    setMachine([...new Set(next)])
  }

  return (
    <div className="replay">
      <section className="replay-head">
        <div>
          <p className="eyebrow">Replay{t.title ? `: ${t.title}` : ''}</p>
          <h1 className="display">Two machines, one program.</h1>
          <p className="lede">
            On the left, Python. On the right, Python as it would behave if <b className="ink-head">{names ? names.charAt(0).toLowerCase() + names.slice(1) : 'nothing were wrong'}</b>.
            Step through both and watch for the first line where they stop agreeing.
          </p>
        </div>
        <div className="replay-controls">
          <label>Program
            <select value={ITEMS.find((i) => i.code === code)?.id ?? ''} onChange={(e) => { const it = ITEMS.find((i) => i.id === e.target.value); if (it) { setCode(it.code); setTarget({ code: it.code, machine, title: it.title }) } }}>
              <option value="">Your own code</option>
              {ITEMS.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
          </label>
          {[0, 1].map((slot) => (
            <label key={slot}>{slot === 0 ? 'Wrong belief' : 'plus (optional)'}
              <select value={machine[slot] ?? ''} onChange={(e) => setSlot(slot, e.target.value)}>
                <option value="">{slot === 0 ? 'none: plain Python' : 'nothing else'}</option>
                {MISCONCEPTIONS.map((m) => <option key={m.id} value={m.id}>{m.short}</option>)}
              </select>
            </label>
          ))}
          <button className="btn btn-ghost" onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit the code'}</button>
        </div>
      </section>

      {editing && <textarea className="answer code-edit" rows={Math.max(6, code.split('\n').length + 1)} value={code} spellCheck={false} onChange={(e) => setCode(e.target.value)} />}

      <div className="stepper">
        <button className="btn btn-ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>← Back</button>
        <input type="range" min={0} max={Math.max(0, total - 1)} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Step" />
        <button className="btn btn-ink" onClick={() => setStep(Math.min(total - 1, step + 1))} disabled={step >= total - 1}>Step →</button>
        {diverge >= 0 ? (
          <button className="btn btn-head" onClick={() => setStep(diverge)}>Jump to where they split (step {diverge + 1})</button>
        ) : (
          <span className="same-note">These two machines behave identically on this program.</span>
        )}
        <span className="step-count">step {step + 1} of {total}</span>
      </div>

      {diverge >= 0 && step >= diverge && (
        <div className="split-banner">
          {step === diverge ? 'This is the step where the two machines first disagree.' : `They split at step ${diverge + 1}.`}{' '}
          {sameOut ? 'Their final output happens to match, so a print question would not catch this.' : 'From here the output differs.'}
        </div>
      )}

      <div className="machines">
        <Machine label="Python" tone="py" code={code} snap={sp} letters={lp} done={step >= py.trace.length - 1} error={py.error} timedOut={py.timedOut} other={sh} otherLetters={lh} split={diverge >= 0 && step >= diverge} />
        <Machine label={`In your head: ${names || 'plain Python'}`} tone="head" code={code} snap={sh} letters={lh} done={step >= head.trace.length - 1} error={head.error} timedOut={head.timedOut} other={sp} otherLetters={lp} split={diverge >= 0 && step >= diverge} />
      </div>

      {machine.length > 0 && (
        <section className="why">
          {machine.map((id) => (
            <div key={id} className="belief-pair wide">
              <p><span className="bp-k head">The wrong rule</span>{MIS_BY_ID[id].belief}</p>
              <p><span className="bp-k py">The real rule</span>{MIS_BY_ID[id].truth}</p>
              <p className="src">Documented in {MIS_BY_ID[id].source}.</p>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

function Machine(props: { label: string; tone: 'py' | 'head'; code: string; snap?: Snapshot; letters: Map<number, string>; done: boolean; error: string | null; timedOut: boolean; other?: Snapshot; otherLetters: Map<number, string>; split: boolean }) {
  const { label, tone, code, snap, letters, done, error, timedOut } = props
  if (!snap) return <div className={`machine mach-${tone}`}><div className="m-head">{label}</div><p className="m-empty">{error ?? 'Nothing to run.'}</p></div>
  const show = (v: SnapVal): React.ReactNode => {
    if (v.t === 'prim') return <span className="v-prim">{v.text}</span>
    if (v.t === 'link') return <span className="v-link" title="still tied to the expression">= {v.expr} <span className="v-now">(now {v.text})</span></span>
    return <span className="v-ref">{letters.get(v.id)}</span>
  }
  const otherVal = (frame: string, name: string) => {
    const f = props.other?.frames.find((x) => x.name === frame)
    const x = f?.vars.find((y) => y.name === name)
    if (!x || !props.other) return null
    const c = (v: SnapVal, s: Snapshot, L: Map<number, string>): string => v.t === 'ref' ? `[${(s.heap.find((h) => h.id === v.id)?.items ?? []).map((i) => c(i, s, L)).join(',')}]` : v.text
    return c(x.val, props.other, props.otherLetters)
  }
  const mine = (v: SnapVal): string => v.t === 'ref' ? `[${(snap.heap.find((h) => h.id === v.id)?.items ?? []).map(mine).join(',')}]` : v.text
  return (
    <div className={`machine mach-${tone}`}>
      <div className="m-head"><span className="m-dot" />{label}</div>
      <Code code={code} active={snap.line > 0 ? snap.line : undefined} tone={tone} compact />
      <div className="m-state">{snap.line > 0 ? `about to run line ${snap.line}` : done ? 'finished' : ''}</div>
      <div className="m-cols">
        <div className="mem">
          <div className="mem-k">Variables</div>
          {snap.frames.map((f) => (
            <div className="frame" key={f.name}>
              <div className="frame-name">{f.name === 'global' ? 'main program' : `inside ${f.name}()`}</div>
              {f.vars.length === 0 && <div className="var empty">(none yet)</div>}
              {f.vars.map((x) => {
                const o = otherVal(f.name, x.name)
                const differs = props.split && o !== null && o !== mine(x.val)
                return <div className={`var ${differs ? 'differs' : ''}`} key={x.name}><span className="var-n">{x.name}</span>{show(x.val)}</div>
              })}
            </div>
          ))}
          {snap.heap.length > 0 && (
            <div className="heap">
              <div className="mem-k">Lists in memory</div>
              {snap.heap.map((h) => (
                <div className="obj" key={h.id}><span className="v-ref">{letters.get(h.id)}</span><span className="obj-items">[{h.items.map((i, k) => <span key={k}>{k > 0 && ', '}{show(i)}</span>)}]</span></div>
              ))}
            </div>
          )}
        </div>
        <div className="outpane">
          <div className="mem-k">Printed so far</div>
          <pre className={`out out-${tone}`}>{snap.out.join('\n') || ' '}</pre>
          {done && error && <div className="m-err">{error}</div>}
          {done && timedOut && <div className="m-err">never finishes</div>}
        </div>
      </div>
    </div>
  )
}
