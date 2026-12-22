import { useState } from 'react'
import { MISCONCEPTIONS } from '../engine/misconceptions'
import type { Analysed } from './Teach'
import { go } from '../App'

// sequential single-hue ramp: light grey -> vermilion
const LO = [242, 243, 244], HI = [196, 62, 22]
function ramp(p: number) {
  const t = Math.pow(Math.max(0, Math.min(1, p)), 0.8)
  const c = LO.map((l, i) => Math.round(l + (HI[i] - l) * t))
  return `rgb(${c.join(',')})`
}

export function Heatmap({ rows, classId }: { rows: Analysed[]; classId: string }) {
  const [all, setAll] = useState(false)
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const max = (id: string) => Math.max(...rows.map((r) => r.sum.marginals[id as keyof typeof r.sum.marginals]))
  const cols = MISCONCEPTIONS.filter((m) => all || max(m.id) >= 0.25)
    .sort((a, b) => rows.filter((r) => r.sum.likely.includes(b.id)).length - rows.filter((r) => r.sum.likely.includes(a.id)).length || max(b.id) - max(a.id))
  const sorted = [...rows].sort((a, b) => b.sum.likely.length - a.sum.likely.length || a.st.name.localeCompare(b.st.name))

  return (
    <div className="heat-wrap">
      <div className="heat-controls no-print">
        <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> show all 20 beliefs ({cols.length} shown)</label>
        <span className="heat-legend" aria-hidden>
          <span>0%</span><span className="heat-ramp" style={{ background: `linear-gradient(to right, ${ramp(0)}, ${ramp(0.5)}, ${ramp(1)})` }} /><span>100% sure</span>
        </span>
      </div>
      <div className="heat-scroll" onMouseLeave={() => setTip(null)}>
        <table className="heat">
          <thead>
            <tr>
              <th className="heat-corner">Student</th>
              {cols.map((m) => <th key={m.id} className="heat-col"><span>{m.short}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.st.id}>
                <th className="heat-name"><a href={`#/class/${classId}/s/${r.st.id}`}>{r.st.name}</a></th>
                {cols.map((m) => {
                  const p = r.sum.marginals[m.id]
                  const label = `${r.st.name}: ${m.short}, ${Math.round(p * 100)}%`
                  return (
                    <td key={m.id}>
                      <button className={`heat-cell ${p >= 0.5 ? 'is-hot' : ''}`} style={{ background: ramp(p) }} aria-label={label}
                        onClick={() => go(`/class/${classId}/s/${r.st.id}`)}
                        onMouseEnter={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setTip({ x: b.left + b.width / 2, y: b.top, text: label }) }}
                        onFocus={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setTip({ x: b.left + b.width / 2, y: b.top, text: label }) }}
                        onBlur={() => setTip(null)}>
                        {p >= 0.5 ? Math.round(p * 100) : ''}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th className="heat-name fine">students</th>
              {cols.map((m) => <td key={m.id} className="heat-total">{rows.filter((r) => r.sum.likely.includes(m.id)).length || ''}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
      {tip && <div className="heat-tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  )
}
