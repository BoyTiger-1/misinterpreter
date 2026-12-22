import { useEffect, useMemo, useState } from 'react'
import { explainers, itemTable, machineOutput } from '../engine/diagnose'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { run } from '../engine/interp'
import { printed } from '../engine/session'
import { ITEMS, type Item } from '../engine/items'
import { setData, uid, useData } from '../store'
import { Code } from './Code'
import { go, type ReplayTarget } from '../App'

const SAMPLE = `def add_item(cart, item):
    cart.append(item)
    return len(cart)

mine = ["pen"]
yours = mine
add_item(yours, "ink")
print(mine, yours[1])`

export function auditCode(code: string) {
  const r = run(code)
  const syntax = r.error?.startsWith('SyntaxError') ? r.error : null
  if (syntax) return { syntax, pyError: null, timedOut: false, groups: [], caught: 0 }
  const base = machineOutput(code, []).join('\n')
  const map = new Map<string, MisId[]>([[base, []]])
  const raw = new Map<string, string>([[base, printed(code)]])
  for (const m of MISCONCEPTIONS) {
    const o = machineOutput(code, [m.id]).join('\n')
    map.set(o, [...(map.get(o) ?? []), m.id])
    if (!raw.has(o)) raw.set(o, printed(code, [m.id]))
  }
  const groups = [...map.entries()].map(([key, ids]) => ({ key, out: raw.get(key)!, ids, isPython: key === base }))
    .sort((a, b) => Number(b.isPython) - Number(a.isPython) || b.ids.length - a.ids.length)
  const caught = MISCONCEPTIONS.length - (groups.find((g) => g.isPython)?.ids.length ?? 0)
  return { syntax: null, pyError: r.error, timedOut: r.timedOut, groups, caught }
}

export function Studio({ editId, openReplay }: { editId?: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const existing = data.questions.find((q) => q.id === editId)
  const [title, setTitle] = useState(existing?.title ?? '')
  const [code, setCode] = useState(existing?.code ?? SAMPLE)
  const [answer, setAnswer] = useState(`['pen'] ink`)
  const [saved, setSaved] = useState('')
  useEffect(() => { setTitle(existing?.title ?? ''); setCode(existing?.code ?? SAMPLE); setSaved('') }, [editId]) // eslint-disable-line react-hooks/exhaustive-deps

  const a = useMemo(() => auditCode(code), [code])
  const shared = a.groups.filter((g) => !g.isPython && g.ids.length > 1)
  const expl = useMemo(() => {
    if (!answer.trim() || a.syntax) return []
    return explainers(itemTable({ id: 'draft', title: 'draft', code }), answer.split('\n'))
  }, [answer, code, a.syntax])
  const best = expl.length ? expl[0].distance : 0
  const top = expl.filter((e) => e.distance === best).slice(0, 6)

  const checks = [
    { ok: !a.syntax, text: a.syntax ? `Doesn't parse: ${a.syntax}` : 'Parses as Python (the subset intro courses use)', block: true },
    { ok: !a.timedOut, text: a.timedOut ? 'Never finishes under real Python' : 'Finishes', block: true },
    { ok: !a.pyError, text: a.pyError ? `Python itself raises ${a.pyError.split(':')[0]}; fine if that's the point, but most questions shouldn't crash` : 'Runs without an error', block: false },
    { ok: a.caught > 0, text: a.caught > 0 ? `Catches ${a.caught} of ${MISCONCEPTIONS.length} beliefs` : 'Catches no beliefs: every wrong machine prints the same thing as Python', block: true },
    { ok: shared.length === 0, text: shared.length ? `${shared.length} wrong answer${shared.length > 1 ? 's are' : ' is'} shared by two or more beliefs; the engine will need other questions to separate them` : 'Every wrong answer points to one belief', block: false },
  ]
  const canSave = title.trim() && checks.every((c) => c.ok || !c.block)

  function save() {
    if (!canSave) return
    const item: Item = { id: existing?.id ?? uid('q'), title: title.trim(), code }
    setData((d) => ({
      ...d,
      questions: existing ? d.questions.map((q) => (q.id === item.id ? item : q)) : [item, ...d.questions],
      // keep classes that use this question in sync
      classes: d.classes.map((c) => ({ ...c, custom: c.custom.map((q) => (q.id === item.id ? item : q)) })),
    }))
    setSaved('Saved to your questions.')
    if (!existing) go(`/studio/${item.id}`)
  }
  function remove() {
    if (!existing || !confirm(`Delete "${existing.title}"? Classes that already use it keep their copy.`)) return
    setData((d) => ({ ...d, questions: d.questions.filter((q) => q.id !== existing.id) }))
    go('/studio')
  }

  return (
    <div className="studio">
      <p className="eyebrow">Question studio</p>
      <h1 className="display">Write a question. See what it can catch.</h1>
      <p className="lede">
        Type a short program. As you type, it runs on every wrong machine and the answers students would give get grouped. A belief
        that prints the same thing as Python is invisible to this question; two beliefs that print the same wrong answer can't be
        told apart by it. Save it and add it to any class.
      </p>
      <div className="studio-grid">
        <aside className="lib">
          <div className="lib-head">
            <h2 className="side-title">Your questions</h2>
            <a className="btn btn-ghost sm" href="#/studio">New</a>
          </div>
          {data.questions.length === 0 && <p className="fine">None yet. Saved questions show up here.</p>}
          <ul className="lib-list">
            {data.questions.map((q) => (
              <li key={q.id}><a href={`#/studio/${q.id}`} className={q.id === editId ? 'is-on' : ''}>{q.title}</a></li>
            ))}
          </ul>
          {!existing && (<>
          <label className="answer-label" htmlFor="frombank">Start from a built-in question</label>
          <select id="frombank" className="input" value="" onChange={(e) => { const it = ITEMS.find((i) => i.id === e.target.value); if (it) { setTitle(it.title + ' (my version)'); setCode(it.code) } }}>
            <option value="">Choose…</option>
            {ITEMS.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
          </>)}
        </aside>
        <div>
          <label className="answer-label" htmlFor="qtitle">Title</label>
          <input id="qtitle" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Shopping cart" maxLength={60} />
          <label className="answer-label" htmlFor="acode">Program</label>
          <textarea id="acode" className="answer code-edit" rows={Math.max(9, code.split('\n').length + 1)} value={code} spellCheck={false} autoCapitalize="off" onChange={(e) => { setCode(e.target.value); setSaved('') }} />
          <ul className="checks">
            {checks.map((c) => <li key={c.text} className={c.ok ? 'ok' : c.block ? 'bad' : 'warn'}>{c.text}</li>)}
          </ul>
          <div className="qactions">
            <button className="btn btn-ink" onClick={save} disabled={!canSave}>{existing ? 'Save changes' : 'Save question'}</button>
            {!title.trim() && <span className="fine">Give it a title to save.</span>}
            {saved && <span className="ok-note" role="status">{saved} <a href="#/teach">Add it to a class →</a></span>}
            {existing && <button className="btn btn-ghost right danger" onClick={remove}>Delete</button>}
          </div>
          <div className="audit-stats">
            <div className="stat"><span className="stat-n">{a.caught}<small>/{MISCONCEPTIONS.length}</small></span><span className="stat-k">beliefs it can catch</span></div>
            <div className="stat"><span className="stat-n">{Math.max(0, a.groups.length - 1)}</span><span className="stat-k">distinct wrong answers</span></div>
            <div className="stat"><span className="stat-n">{shared.length}</span><span className="stat-k">answers shared by 2+ beliefs</span></div>
          </div>
          <label className="answer-label" htmlFor="aans">Try a student's answer</label>
          <textarea id="aans" className="answer" rows={2} value={answer} spellCheck={false} onChange={(e) => setAnswer(e.target.value)} />
          <div className="explain">
            {top.length === 0 ? null : top[0].machine.length === 0 && best === 0 ? <p>That is exactly what Python prints.</p> : (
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
          <h2 className="side-title">What this question can see{!a.syntax && `: ${a.caught} of ${MISCONCEPTIONS.length} rules`}</h2>
          {!a.syntax && (
            <ul className="catch20" aria-label={`${a.caught} of ${MISCONCEPTIONS.length} beliefs change the output`}>
              {[...MISCONCEPTIONS].sort((x, y) => Number(a.groups.find((g) => g.isPython)?.ids.includes(x.id)) - Number(a.groups.find((g) => g.isPython)?.ids.includes(y.id))).map((m) => {
                const hidden = a.groups.find((g) => g.isPython)?.ids.includes(m.id)
                return <li key={m.id} className={hidden ? 'hid' : 'on'} title={m.belief}><i aria-hidden="true" />{m.short}<span className="sr-only">{hidden ? ' (invisible here)' : ' (caught)'}</span></li>
              })}
            </ul>
          )}
          <h2 className="side-title">Answers students would give</h2>
          {a.syntax && <p className="m-err">Fix the syntax error to see the answers.</p>}
          {a.groups.map((g) => (
            <div className={`group ${g.isPython ? 'g-py' : 'g-head'}`} key={g.key}>
              <pre className={`out ${g.isPython ? 'out-py' : 'out-head'}`}>{g.out || '(prints nothing)'}</pre>
              {g.isPython ? (
                g.ids.length === 0 ? <p className="g-k">What Python prints. Every belief changes this output.</p> : (
                  <details className="g-hidden">
                    <summary className="g-k">What Python prints. {g.ids.length} belief{g.ids.length > 1 ? 's' : ''} print the same thing, so this question can't see them.</summary>
                    <div className="g-ids">{g.ids.map((id) => <button key={id} className="chip chip-quiet" onClick={() => openReplay({ code, machine: [id] })} title={MIS_BY_ID[id].belief}>{MIS_BY_ID[id].short}</button>)}</div>
                  </details>
                )
              ) : (
                <div className="g-ids">
                  <span className="g-k">{g.ids.length > 1 ? 'Shared by:' : 'Only:'}</span>
                  {g.ids.map((id) => <button key={id} className="chip chip-head" onClick={() => openReplay({ code, machine: [id] })} title={MIS_BY_ID[id].belief}>{MIS_BY_ID[id].short}</button>)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <details className="preview-q"><summary>Preview as students see it</summary><Code code={code} /></details>
    </div>
  )
}
