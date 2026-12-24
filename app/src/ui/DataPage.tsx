import { useRef, useState } from 'react'
import { Icon } from './kit'
import { download, getData, replaceAll, useData, type Data } from '../store'

export function DataPage() {
  const data = useData()
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const size = new Blob([JSON.stringify(data)]).size
  const results = data.classes.reduce((s, c) => s + c.students.length, 0)

  async function restore(f: File | undefined) {
    if (!f) return
    try {
      const d = JSON.parse(await f.text()) as Data
      if (d.v !== 1 || !Array.isArray(d.classes)) throw new Error()
      if (!confirm('Replace everything on this device with the backup?')) return
      replaceAll(d)
      setMsg(`Restored ${d.classes.length} classes, ${d.questions.length} questions and ${d.sessions.length} sessions.`)
    } catch {
      setMsg("That file isn't a Misinterpreter backup.")
    }
    if (file.current) file.current.value = ''
  }

  return (
    <div className="datapage">
      <div className="page-top"><h1 className="h1">Student work never leaves this computer.</h1><p className="lead">There is no server and there are no accounts. Everything is kept in this browser, so clearing the browser deletes it.</p></div>
      <div className="data-grid">
        <section className="sheet">
          <h2 className="h2">Kept here now</h2>
          <ul className="tally"><li><b>{data.classes.length}</b>{data.classes.length === 1 ? 'class' : 'classes'}</li><li><b>{results}</b>{results === 1 ? 'student result' : 'student results'}</li><li><b>{data.questions.length}</b>of your questions</li><li><b>{data.sessions.length}</b>practice {data.sessions.length === 1 ? 'session' : 'sessions'}</li></ul>
          <p className="fine">{(size / 1024).toFixed(1)} KB used, of roughly 5 MB most browsers allow.</p>
        </section>
        <section className="sheet">
          <h2 className="h2">Back it up or move it</h2>
          <p>One file holds everything, including student names. Keep it somewhere your school allows.</p>
          <button className="btn main" onClick={() => download(`misinterpreter-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getData(), null, 1))}><Icon n="down" />Save a backup</button>
          <label className="btn file">Open a backup<input ref={file} type="file" accept=".json,application/json" onChange={(e) => restore(e.target.files?.[0])} /></label>
        </section>
        <section className="sheet">
          <h2 className="h2">What a student sends you</h2>
          <p>Only their code or file: the name they typed, which questions they saw and what they wrote. Nothing is sent until they send it.</p>
          <button className="btn quiet" onClick={() => { if (confirm('Delete every class, result, question and session from this browser? This cannot be undone.')) { replaceAll({ v: 1, classes: [], questions: [], sessions: [], onboarded: false }); setMsg('Everything was deleted.') } }}>Delete everything</button>
        </section>
      </div>
      {msg && <p className="toast" role="status">{msg}</p>}
    </div>
  )
}
