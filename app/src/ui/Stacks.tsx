import { useMemo, useState } from 'react'
import { nextJob, sortPile, type DeskClass } from '../desk/pile'
import { nextSchoolDay } from '../desk/pile'
import type { MisId } from '../engine/misconceptions'
import { useData } from '../store'
import { Desk, type StackKey } from './Desk'
import { StackPanel } from './StackPanel'
import { cleanName, isSample, patchClass, plural, useRows } from './kit'
import { go, type ReplayTarget } from '../App'

export function planFor(c: DeskClass, rule: MisId) {
  if (c.plan?.rule === rule) return
  patchClass(c.id, { plan: { rule, minutes: c.plan?.minutes ?? 15, date: c.plan?.taughtAt || !c.plan ? nextSchoolDay() : c.plan.date, time: c.plan?.time ?? '09:00', notes: '' } })
}

export function StacksPage({ classId, openReplay }: { classId: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId) as DeskClass | undefined
  const rows = useRows(c)
  const pile = useMemo(() => sortPile(rows), [rows])
  const [sel, setSel] = useState<StackKey | null>(null)
  const [zoom, setZoom] = useState(false)
  if (!c) return null
  const next = nextJob(c, data.classes, pile.stacks)
  if (!rows.length) return (
    <div className="empty-desk">
      <h1 className="words"><span>Nothing handed </span><span>in yet. </span></h1>
      <div className="slip-tray" aria-hidden="true" />
      <p className="lead">{cleanName(c)} is ready. Send the link, or print a worksheet and type the answers in.</p>
      <a className="btn main big" href={`#${next.path}`}>{next.label}</a>
    </div>
  )
  const selected = sel ?? pile.stacks[0]?.id ?? 'right'
  const pick = (k: StackKey) => { setSel(k); setZoom(true) }
  return (
    <Desk pile={pile} students={rows.length} words={[plural(pile.total, 'answer') + '.', plural(rows.length, 'student') + '.']} sorted onSorted={() => undefined} selected={selected} onSelect={pick} zoom={zoom}
      panel={<>
        <StackPanel pile={pile} selected={selected} onSelect={pick} students={rows.length} classId={c.id} openReplay={openReplay}
          primary={(rule) => c.followOf
            ? <a className="btn main" href={`#/class/${c.id}/check`}>See what changed</a>
            : <button className="btn main" onClick={() => { planFor(c, rule); go(`/class/${c.id}/tomorrow`) }}>{c.plan?.rule === rule ? 'Open tomorrow’s lesson' : 'Teach this tomorrow'}</button>}
          note={<p className="fine">{zoom && <button className="link" onClick={() => setZoom(false)}>See the whole desk</button>} {isSample(c) && 'Made-up students. '}A student with two wrong rules is counted in both stacks. A rule counts when the engine is at least 50% sure.</p>} />
      </>} />
  )
}
