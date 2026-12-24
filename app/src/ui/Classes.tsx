import { useCallback, useMemo, useState } from 'react'
import { ITEMS } from '../engine/items'
import { MIS_BY_ID } from '../engine/misconceptions'
import { nextJob, sortPile, type DeskClass } from '../desk/pile'
import { poolOf, setData, uid, useData, type ClassRoom, type StudentResult } from '../store'
import { Report } from './Report'
import { Runner } from './Runner'
import { cleanName, Pile, day, isSample, plural, useRows } from './kit'
import { keepSample } from './sample'
import type { SessionState } from '../engine/session'
import { go, type ReplayTarget } from '../App'

export function Classes() {
  const data = useData()
  const [name, setName] = useState('')
  const [maxQ, setMaxQ] = useState(12)
  const [mine, setMine] = useState<string[]>([])
  const [find, setFind] = useState('')
  function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const c: ClassRoom = { id: uid('c'), name: name.trim(), createdAt: Date.now(), bankIds: ITEMS.map((i) => i.id), custom: data.questions.filter((q) => mine.includes(q.id)), maxQuestions: maxQ, students: [] }
    setData((d) => ({ ...d, classes: [c, ...d.classes] }))
    go(`/class/${c.id}/collect`)
  }
  const list = data.classes.filter((c) => c.name.toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <div className="shelf">
      <form className="new-class sheet" onSubmit={create}>
        <h1 className="h1">{data.classes.length ? 'New class' : 'Start your first class'}</h1>
        <label className="field" htmlFor="cname">What do you call it?<input id="cname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Period 2, AP CSP" maxLength={80} autoComplete="off" /></label>
        <label className="field" htmlFor="cmax">Questions for each student
          <select id="cmax" value={maxQ} onChange={(e) => setMaxQ(Number(e.target.value))}>{[8, 10, 12, 15].map((n) => <option key={n} value={n}>Up to {n}, about {Math.round(n * 0.8)} minutes</option>)}</select></label>
        {data.questions.length > 0 && <fieldset><legend>Add your own questions to the {ITEMS.length} built in</legend>{data.questions.map((q) => <label key={q.id} className="tickbox"><input type="checkbox" checked={mine.includes(q.id)} onChange={(e) => setMine(e.target.checked ? [...mine, q.id] : mine.filter((x) => x !== q.id))} />{q.title}</label>)}</fieldset>}
        <button className="btn main" disabled={!name.trim()}>Make the class</button>
        <p className="fine">Next you send a link, or print a worksheet. No student accounts.</p>
      </form>
      <section className="folders" aria-label="Your classes">
        {data.classes.length > 0 ? (
          <>
            <div className="folders-top"><h2 className="h1">Your classes</h2>{data.classes.length > 4 && <label className="find"><span className="sr-only">Find a class</span><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a class" /></label>}</div>
            <ul>{list.map((c) => <Folder key={c.id} c={c as DeskClass} all={data.classes} />)}</ul>
            {!list.length && <p className="lead">No class matches “{find}”.</p>}
          </>
        ) : <div className="no-class"><Pile n={24} big /><h2 className="h1">Or look around first</h2><p className="lead">Open a sample class of 24 made-up students, with its work already handed in.</p></div>}
        {!data.classes.some(isSample) && <button className="btn" onClick={() => go(`/class/${keepSample()}`)}>Open a sample class</button>}
      </section>
    </div>
  )
}

function Folder({ c, all }: { c: DeskClass; all: ClassRoom[] }) {
  const rows = useRows(c)
  const pile = useMemo(() => sortPile(rows), [rows])
  const next = nextJob(c, all, pile.stacks)
  const top = pile.stacks[0]
  return (
    <li className="cfolder">
      <a className="cfolder-tab" href={`#/class/${c.id}`}>{cleanName(c)}</a>
      <div className="cfolder-in">
        <p className="cfolder-say">{c.students.length ? <><b>{c.students.length}</b> handed in. {top ? <>Biggest stack: <b>{MIS_BY_ID[top.id].short}</b>, {plural(top.students.length, 'student')}.</> : 'No wrong rule stands out.'}</> : 'Waiting for work.'}</p>
        <a className="btn main" href={`#${next.path}`}>{next.label}</a>
        <p className="fine">{isSample(c) && 'Made-up students. '}{c.followOf && 'Second check. '}Made {day(c.createdAt)}</p>
      </div>
    </li>
  )
}

export function StudentPage({ classId, studentId, openReplay }: { classId: string; studentId: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const rows = useRows(c)
  const i = rows.findIndex((r) => r.st.id === studentId)
  if (!c || i < 0) return <div className="blank"><div><h1 className="h1">That student isn’t in this class.</h1><p className="lead">Their work may have been removed.</p><a className="btn main" href={`#/class/${classId}/marks`}>Back to the mark book</a></div></div>
  const { st, state } = rows[i]
  const prev = rows[i - 1], next = rows[i + 1]
  const remove = () => {
    if (!confirm(`Remove ${st.name}’s work from this class?`)) return
    setData((d) => ({ ...d, classes: d.classes.map((x) => (x.id === classId ? { ...x, students: x.students.filter((s) => s.id !== studentId) } : x)) }))
    go(`/class/${classId}/marks`)
  }
  return (
    <Report state={state} who={st.name} meta={`${cleanName(c)}${isSample(c) ? ' (made-up students)' : ''}, ${day(st.submittedAt)}`} openReplay={openReplay} classId={classId}
      actions={<>
        {prev && <a className="btn" href={`#/class/${classId}/s/${prev.st.id}`}>← {prev.st.name}</a>}
        {next && <a className="btn" href={`#/class/${classId}/s/${next.st.id}`}>{next.st.name} →</a>}
        <button className="btn quiet" onClick={remove}>Remove</button>
      </>} />
  )
}

export function RunOnDevice({ classId }: { classId: string }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const [name, setName] = useState('')
  const [started, setStarted] = useState(false)
  const onDone = useCallback((s: SessionState) => {
    const st: StudentResult = { id: uid('st'), name: name.trim(), submittedAt: Date.now(), answers: s.answers, via: 'device' }
    setData((d) => ({ ...d, classes: d.classes.map((x) => (x.id === classId ? { ...x, students: [...x.students, st] } : x)) }))
    go(`/class/${classId}/s/${st.id}`)
  }, [name, classId])
  if (!c) return null
  if (!started) return (
    <form className="cover sheet" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setStarted(true) }}>
      <p className="cover-class">{cleanName(c)}</p>
      <h1 className="h1">Hand this device to a student.</h1>
      <p className="lead">Their work goes straight into the class when they finish.</p>
      <label className="field" htmlFor="sname">Student’s name<input id="sname" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" /></label>
      <button className="btn main" disabled={!name.trim()}>Start</button>
    </form>
  )
  return <Runner pool={poolOf(c)} maxQ={c.maxQuestions} onDone={onDone} demo={false} engineDefault={false} who={name.trim()} />
}
