import { useCallback, useEffect, useState } from 'react'
import { Runner } from './Runner'
import { bankIdsOf, decode, poolOf, type JoinPayload } from '../store'
import { saveSession } from './Practice'
import type { SessionState } from '../engine/session'
import { go, type ReplayTarget } from '../App'

export function Join({ code }: { code: string; openReplay: (t: ReplayTarget) => void }) {
  const [p, setP] = useState<JoinPayload | null>(null)
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [started, setStarted] = useState(false)

  useEffect(() => {
    if (!code) { setErr('This join link is missing its class code.'); return }
    decode<JoinPayload>(code).then((x) => { if (x?.v !== 1 || !x.c) throw new Error('bad'); setP(x) }).catch(() => setErr("This join link is damaged or incomplete. Ask your teacher to copy it again; links can get cut off when pasted."))
  }, [code])

  const onDone = useCallback((s: SessionState) => {
    if (!p) return
    const saved = saveSession(s, { name: name.trim(), classId: p.c, className: p.n, bankIds: bankIdsOf(p), custom: p.q })
    go(`/me/${saved.id}`)
  }, [p, name])

  if (err) return <div className="empty"><p className="eyebrow">Join a class</p><h1 className="display">That link didn't work.</h1><p className="lede">{err}</p><a className="btn btn-ghost" href="#/practice">Practice on your own instead</a></div>
  if (!p) return <div className="empty"><p className="lede">Opening the class…</p></div>

  const pool = poolOf({ bankIds: bankIdsOf(p), custom: p.q })
  if (!started) {
    return (
      <div className="join">
        <p className="eyebrow">You've been invited to</p>
        <h1 className="display">{p.n}</h1>
        <p className="lede">
          You'll read up to {p.m} short Python programs and type what each one prints. There's no grade: the point is to find which
          rules about Python you have right and which ones are a bit off. It takes about {Math.round(p.m * 0.8)} minutes.
        </p>
        <form className="join-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setStarted(true) }}>
          <label htmlFor="sname" className="answer-label">Your name, as your teacher knows you</label>
          <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} placeholder="e.g. Sam Rivera" />
          <button className="btn btn-ink" disabled={!name.trim()}>Start</button>
        </form>
        <p className="fine">Your answers stay in this browser until you choose to send them to your teacher at the end.</p>
      </div>
    )
  }
  return (
    <div className="diag">
      <p className="eyebrow">{p.n} · {name}</p>
      <Runner pool={pool} maxQ={p.m} onDone={onDone} demo={false} engineDefault={false} />
    </div>
  )
}
