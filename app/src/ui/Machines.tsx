// One program run twice, once as Python and once with a wrong rule switched on, and the board of 211 possibilities.
import { useMemo } from 'react'
import { run } from '../engine/interp'
import { MACHINES, type Machine } from '../engine/diagnose'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { canon, letterMap } from './Replay'
import { Code } from './Code'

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

// The program once, with the line where the two part ways marked, then what each one prints.
export function Split({ code, mind, wrote, who = 'With the wrong rule', hand = 'hand-a' }: { code: string; mind: MisId[]; wrote?: string; who?: string; hand?: string }) {
  const info = useMemo(() => splitInfo(code, mind), [code, mind])
  return (
    <div className="split">
      <div className="split-code">
        <Code code={code} mark={info.splitLine || undefined} />
        {info.splitLine > 0 && <p className="split-note">They part ways at line {info.splitLine}.</p>}
      </div>
      <div className="split-outs">
        <div><span className="k">{who}</span><pre className={`wrote ${hand}`}>{(wrote ?? info.hdOut) || ' '}</pre></div>
        <div><span className="k">Python prints</span><pre className="redpen">{info.pyOut || ' '}</pre></div>
      </div>
    </div>
  )
}

// The 211 hypotheses as small sheets, shaded by how likely each still is.
export function SuspectField({ probs, answered }: { probs: number[]; answered?: number }) {
  const max = Math.max(...probs)
  const alive = probs.filter((p) => p >= max * 0.05).length
  const rows: [string, number[]][] = [
    ['No wrong rule', [0]],
    ['One wrong rule', MACHINES.map((m, i) => (m.length === 1 ? i : -1)).filter((i) => i >= 0)],
    ['Two together', MACHINES.map((m, i) => (m.length === 2 ? i : -1)).filter((i) => i >= 0)],
  ]
  return (
    <figure className="suspects" aria-label={`${alive} of ${MACHINES.length} possibilities still fit the answers`}>
      {rows.map(([label, idx]) => (
        <div className="sus-row" key={label}>
          <span className="sus-k">{label}</span>
          <div className="sus-dots">{idx.map((i) => <i key={i} style={{ opacity: Math.max(0.1, Math.sqrt(probs[i] / max)) }} title={`${nameOf(MACHINES[i]) || 'Python'}: ${(probs[i] * 100).toFixed(probs[i] < 0.01 ? 2 : 0)}%`} />)}</div>
        </div>
      ))}
      <figcaption>{answered === 0
        ? <>No answers yet. The shading is the starting guess: most students hold no wrong rule or one, so pairs start faint.</>
        : <><b>{alive}</b> of {MACHINES.length} possibilities still fit the answers. Darker means more likely.</>}</figcaption>
    </figure>
  )
}
