// The product's visual material, shared by every page: the two terminals (Python and "your Python")
// and the field of 211 machines. Cobalt/solid = Python, vermilion/dashed = a wrong Python.
import { useMemo } from 'react'
import { run } from '../engine/interp'
import { MACHINES, machineOutput, type Machine } from '../engine/diagnose'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { canon, letterMap } from './Replay'

export const nameOf = (m: Machine) => m.map((id) => MIS_BY_ID[id].short).join(' + ')

export function splitInfo(code: string, mind: MisId[]) {
  const py = run(code, { trace: true })
  const hd = run(code, { trace: true, mind })
  const lp = letterMap(py.trace), lh = letterMap(hd.trace)
  const total = Math.max(py.trace.length, hd.trace.length)
  let diverge = -1
  for (let i = 0; i < total; i++) if (canon(py.trace[i], lp) !== canon(hd.trace[i], lh)) { diverge = i; break }
  const splitLine = diverge > 0 ? (hd.trace[diverge - 1]?.line || py.trace[diverge - 1]?.line || 0) : 0
  const final = (r: typeof py) => [...r.out, ...(r.error ? ['(error)'] : []), ...(r.timedOut ? ['(runs forever)'] : [])].join('\n')
  return { py, hd, total, diverge, splitLine, pyOut: final(py), hdOut: final(hd) }
}

function Lines({ code, split }: { code: string; split: number }) {
  return (
    <div className="term-code" role="presentation">
      {code.split('\n').map((l, i) => (
        <div key={i} className={`term-line ${split === i + 1 ? 'is-split on' : ''}`}><span className="ln">{i + 1}</span><span className="tx">{l || ' '}</span></div>
      ))}
    </div>
  )
}

// Finished state of both machines on one program, with the line where they split marked.
export function SplitStatic({ code, mind, wrote, rightLabel, size = 'md' }: { code: string; mind: MisId[]; wrote?: string; rightLabel?: string; size?: 'sm' | 'md' }) {
  const info = useMemo(() => splitInfo(code, mind), [code, mind])
  return (
    <div className={`duo duo-${size}`}>
      <div className="term term-py">
        <div className="term-h"><i aria-hidden="true" />Python</div>
        <Lines code={code} split={info.splitLine} />
        <div className="term-out"><span>Prints</span><pre>{info.pyOut || ' '}</pre></div>
      </div>
      <div className="term term-head">
        <div className="term-h"><i aria-hidden="true" />{rightLabel ?? 'Your Python'}<small>{nameOf(mind)}</small></div>
        <Lines code={code} split={info.splitLine} />
        <div className="term-out"><span>{wrote !== undefined ? 'Wrote' : 'Prints'}</span><pre>{(wrote ?? info.hdOut) || ' '}</pre></div>
      </div>
    </div>
  )
}

// What all 211 machines print for one program, grouped.
export interface Group { key: string; out: string; machines: Machine[]; python: boolean }
export function groupsFor(code: string): Group[] {
  const map = new Map<string, Group>()
  for (const m of MACHINES) {
    const k = machineOutput(code, m).join('\n')
    if (!map.has(k)) map.set(k, { key: k, out: k.replace(/^FOREVER$/m, '(runs forever)').replace(/^ERROR$/m, '(error)'), machines: [], python: false })
    const g = map.get(k)!
    g.machines.push(m)
    if (m.length === 0) g.python = true
  }
  return [...map.values()].sort((a, b) => Number(b.python) - Number(a.python) || b.machines.length - a.machines.length)
}

export function OutputField({ groups, youKey, limit = 7, onPick }: { groups: Group[]; youKey?: string; limit?: number; onPick?: (g: Group) => void }) {
  return (
    <div className="field">
      {groups.slice(0, limit).map((g) => {
        const singles = g.machines.filter((m) => m.length === 1)
        const label = g.python ? 'Real Python, plus every machine whose wrong rule never fires here'
          : singles.length ? singles.slice(0, 2).map((m) => MIS_BY_ID[m[0]].short).join(' · ') + (singles.length > 2 ? ` · ${singles.length - 2} more` : '')
          : 'only when two beliefs act together'
        const you = youKey === g.key && !g.python
        const body = (<>
          <div className="fo">{g.out || '(prints nothing)'}{youKey === g.key ? '   ← you' : ''}<small>{label}</small></div>
          <div className="fdots" role="img" aria-label={`${g.machines.length} machines`}>{g.machines.map((m) => <i key={m.join('+') || 'py'} title={nameOf(m) || 'Python'} />)}</div>
        </>)
        return onPick
          ? <button type="button" key={g.key} className={`fgroup pick ${g.python ? 'py' : ''} ${you ? 'you' : ''}`} onClick={() => onPick(g)}>{body}</button>
          : <div key={g.key} className={`fgroup ${g.python ? 'py' : ''} ${you ? 'you' : ''}`}>{body}</div>
      })}
      {groups.length > limit && <p className="fine">and {groups.length - limit} rarer outputs.</p>}
    </div>
  )
}

// The 211 hypotheses as squares, shaded by how likely each still is. Used while a session runs.
export function SuspectField({ probs, answered }: { probs: number[]; answered?: number }) {
  const max = Math.max(...probs)
  const alive = probs.filter((p) => p >= max * 0.05).length
  const rows: [string, number[]][] = [
    ['No wrong rule', [0]],
    ['One wrong rule', MACHINES.map((m, i) => (m.length === 1 ? i : -1)).filter((i) => i >= 0)],
    ['Two together', MACHINES.map((m, i) => (m.length === 2 ? i : -1)).filter((i) => i >= 0)],
  ]
  return (
    <figure className="suspects" aria-label={`${alive} of ${MACHINES.length} machines still fit the answers`}>
      {rows.map(([label, idx]) => (
        <div className="sus-row" key={label}>
          <span className="sus-k">{label}</span>
          <div className="sus-dots">
            {idx.map((i) => {
              const a = Math.sqrt(probs[i] / max)
              return <i key={i} className={i === 0 ? 'py' : ''} style={{ opacity: Math.max(0.08, a) }} title={`${nameOf(MACHINES[i]) || 'Python'}: ${(probs[i] * 100).toFixed(probs[i] < 0.01 ? 2 : 0)}%`} />
            })}
          </div>
        </div>
      ))}
      <figcaption>{answered === 0
        ? <>No answers yet. The shading is the starting guess: most students hold no wrong rule or one, so pairs start faint.</>
        : <><b>{alive}</b> of {MACHINES.length} machines still fit the answers well enough to matter. Darker means more likely.</>}</figcaption>
    </figure>
  )
}
