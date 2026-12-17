import { useMemo, useState } from 'react'
import { explainers, itemTable, machineOutput } from '../engine/diagnose'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { run } from '../engine/interp'
import type { ReplayTarget } from '../App'
import { personaAnswer } from './personas'

const SAMPLE = `def add_item(cart, item):
    cart.append(item)
    return len(cart)

mine = ["pen"]
yours = mine
add_item(yours, "ink")
print(mine, yours[1])`

export function Audit({ openReplay }: { openReplay: (t: ReplayTarget) => void }) {
  const [code, setCode] = useState(SAMPLE)
  const [answer, setAnswer] = useState(`['pen'] ink`)
  const parsed = useMemo(() => run(code), [code])
  const groups = useMemo(() => {
    if (parsed.error?.startsWith('SyntaxError')) return []
    const base = machineOutput(code, []).join('\n')
    const map = new Map<string, MisId[]>()
    const raw = new Map<string, string>()
    map.set(base, [])
    raw.set(base, personaAnswer(code, []))
    for (const m of MISCONCEPTIONS) {
      const o = machineOutput(code, [m.id]).join('\n')
      map.set(o, [...(map.get(o) ?? []), m.id])
      if (!raw.has(o)) raw.set(o, personaAnswer(code, [m.id]))
    }
    return [...map.entries()].map(([key, ids]) => ({ key, out: raw.get(key)!, ids, isPython: key === base }))
  }, [code, parsed])
  const pyGroup = groups.find((g) => g.isPython)
  const caught = MISCONCEPTIONS.length - (pyGroup?.ids.length ?? MISCONCEPTIONS.length)
  const shared = groups.filter((g) => !g.isPython && g.ids.length > 1)
  const expl = useMemo(() => {
    if (!answer.trim() || parsed.error?.startsWith('SyntaxError')) return []
    const t = itemTable({ id: 'custom', title: 'custom', code })
    return explainers(t, answer.split('\n'))
  }, [answer, code, parsed])
  const best = expl.length ? expl[0].distance : 0
  const top = expl.filter((e) => e.distance === best).slice(0, 6)

  return (
    <div className="audit">
      <section>
        <p className="eyebrow">For teachers</p>
        <h1 className="display">Audit a question before you give it.</h1>
        <p className="lede">
          Paste any short program you plan to ask about. The auditor runs it on every wrong machine and groups the answers students
          would give. A belief that prints the same thing as Python is invisible to this question. Two beliefs that print the
          same wrong answer can't be told apart by it.
        </p>
      </section>
      <div className="audit-grid">
        <div>
          <label className="answer-label" htmlFor="acode">Your question</label>
          <textarea id="acode" className="answer code-edit" rows={11} value={code} spellCheck={false} onChange={(e) => setCode(e.target.value)} />
          {parsed.error?.startsWith('SyntaxError') && <p className="m-err">{parsed.error}</p>}
          <div className="audit-stats">
            <div className="stat"><span className="stat-n">{caught}<small>/{MISCONCEPTIONS.length}</small></span><span className="stat-k">beliefs this question can catch</span></div>
            <div className="stat"><span className="stat-n">{groups.length - 1}</span><span className="stat-k">distinct wrong answers it can produce</span></div>
            <div className="stat"><span className="stat-n">{shared.length}</span><span className="stat-k">wrong answers shared by 2+ beliefs</span></div>
          </div>
          <label className="answer-label" htmlFor="aans">A student's answer</label>
          <textarea id="aans" className="answer" rows={3} value={answer} spellCheck={false} onChange={(e) => setAnswer(e.target.value)} />
          <div className="explain">
            {top.length === 0 ? null : top[0].machine.length === 0 && best === 0 ? (
              <p>That is exactly what Python prints.</p>
            ) : (
              <>
                <p>{best === 0 ? 'Printed exactly by:' : `Nothing prints this exactly. Closest (${best} line${best > 1 ? 's' : ''} off):`}</p>
                <ul>
                  {top.map((e) => (
                    <li key={e.machine.join()}>
                      {e.machine.length ? e.machine.map((id) => MIS_BY_ID[id].short).join(' + ') : 'Python itself (a slip?)'}
                      {e.machine.length > 0 && <button className="link" onClick={() => openReplay({ code, machine: e.machine, answer })}>replay</button>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
        <div className="groups">
          {groups.sort((a, b) => Number(b.isPython) - Number(a.isPython) || b.ids.length - a.ids.length).map((g) => (
            <div className={`group ${g.isPython ? 'g-py' : 'g-head'}`} key={g.key}>
              <pre className={`out ${g.isPython ? 'out-py' : 'out-head'}`}>{g.out || '(prints nothing)'}</pre>
              <div className="g-ids">
                <span className="g-k">{g.isPython ? 'Python, and beliefs this question cannot see:' : g.ids.length > 1 ? 'Shared by:' : 'Only:'}</span>
                {g.ids.length === 0 && g.isPython && <span className="chip chip-py">none, every belief changes the output</span>}
                {g.ids.map((id) => (
                  <button key={id} className={`chip ${g.isPython ? 'chip-quiet' : 'chip-head'}`} onClick={() => openReplay({ code, machine: [id] })} title={MIS_BY_ID[id].belief}>{MIS_BY_ID[id].short}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
