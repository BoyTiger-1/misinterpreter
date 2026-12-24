import { useEffect, useMemo, useState } from 'react'
import { explainers, itemTable, machineOutput } from '../engine/diagnose'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { run } from '../engine/interp'
import { printed } from '../engine/session'
import { ITEMS, type Item } from '../engine/items'
import { setData, uid, useData } from '../store'
import { plural } from './kit'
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
  const close = expl.filter((e) => e.distance === best)
  // a pair adds nothing when one of its rules already gives the same answer
  const top = close.filter((e) => !close.some((o) => o.machine.length < e.machine.length && o.machine.every((id) => e.machine.includes(id)))).slice(0, 6)

  const checks = [
    { ok: !a.syntax, text: a.syntax ? `Can’t read it: ${a.syntax}` : 'Reads as Python', block: true },
    { ok: !a.timedOut, text: a.timedOut ? 'It never finishes' : 'It finishes', block: true },
    { ok: !a.pyError, text: a.pyError ? `It crashes with ${a.pyError.split(':')[0]}. Fine, if that is the point` : 'It runs without an error', block: false },
    { ok: a.caught > 0, text: a.caught > 0 ? `It can catch ${plural(a.caught, 'wrong rule')}` : 'It catches nothing: every wrong rule prints the same as Python', block: true },
    { ok: shared.length === 0, text: shared.length ? `${plural(shared.length, 'wrong answer')} could come from more than one rule, so students will get other questions to tell them apart` : 'Every wrong answer points to one rule', block: false },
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

  const hidden = a.groups.find((g) => g.isPython)?.ids ?? []
  return (
    <div className="studio">
      <div className="page-top"><h1 className="h1">{existing ? 'Edit your question' : 'Write a question'}</h1><p className="lead">Type a short program. You’ll see at once what students with each wrong rule would write.</p></div>
      <div className="st-grid">
        <section className="sheet st-write">
          <div className="st-pick">
            {data.questions.length > 0 && <label className="field">Your questions<select value={existing?.id ?? ''} onChange={(e) => go(e.target.value ? `/studio/${e.target.value}` : '/studio')}><option value="">New question</option>{data.questions.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}</select></label>}
            {!existing && <label className="field">Start from<select value="" onChange={(e) => { const it = ITEMS.find((i) => i.id === e.target.value); if (it) { setTitle(it.title + ' (my version)'); setCode(it.code) } }}><option value="">a built-in question…</option>{ITEMS.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
          </div>
          <label className="field" htmlFor="qtitle">Title<input id="qtitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Shopping cart" maxLength={60} /></label>
          <label className="field" htmlFor="acode">Program<textarea id="acode" className="codebox big" rows={Math.max(8, code.split('\n').length + 1)} value={code} spellCheck={false} autoCapitalize="off" onChange={(e) => { setCode(e.target.value); setSaved('') }} /></label>
          <ul className="checks">{checks.map((c) => <li key={c.text} className={c.ok ? 'ok' : c.block ? 'bad' : 'note'}><span aria-hidden="true">{c.ok ? '✓' : c.block ? '✗' : '!'}</span>{c.text}</li>)}</ul>
          <div className="row"><button className="btn main" onClick={save} disabled={!canSave}>{existing ? 'Save changes' : 'Save question'}</button>{existing && <button className="btn quiet" onClick={remove}>Delete</button>}{!title.trim() && <span className="fine">Give it a title to save it.</span>}{saved && <span className="ok" role="status">{saved} <a href="#/teach">Add it to a class</a></span>}</div>
        </section>
        <section className="st-see">
          <h2 className="h2">{a.syntax ? 'Fix the program to see what it catches' : `It can catch ${a.caught} of ${MISCONCEPTIONS.length} wrong rules`}</h2>
          <div className="st-answers">{a.groups.map((g) => (
            <article className={`answer ${g.isPython ? 'is-py' : ''}`} key={g.key}>
              <pre className={g.isPython ? 'redpen' : 'wrote hand-a'}>{g.out || '(prints nothing)'}</pre>
              {g.isPython ? <p><b>Right answer.</b> {hidden.length > 0 && `${hidden.length} rules also give this, so this question can’t see them.`}</p>
                : <ul>{g.ids.map((id) => <li key={id}><button className="link" onClick={() => openReplay({ code, machine: [id] })} title={MIS_BY_ID[id].belief}>{MIS_BY_ID[id].short}</button></li>)}</ul>}
            </article>))}</div>
          <div className="st-try"><label className="field" htmlFor="aans">Try a student’s answer<textarea id="aans" className="write hand-a" rows={2} value={answer} spellCheck={false} onChange={(e) => setAnswer(e.target.value)} /></label>
            <div aria-live="polite">{top.length === 0 ? null : top[0].machine.length === 0 && best === 0 ? <p>That is exactly what Python prints.</p> : <><p>{best === 0 ? 'This is exactly what you would write if you thought:' : `Nothing gives exactly this. The closest, ${best} line${best > 1 ? 's' : ''} off:`}</p><ul>{top.map((e) => <li key={e.machine.join()}>{e.machine.length ? e.machine.map((id) => MIS_BY_ID[id].short).join(' + ') : 'Python itself. Maybe a slip.'}</li>)}</ul></>}</div></div>
        </section>
      </div>
    </div>
  )
}
