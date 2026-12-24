// The desk on screen: the 3D scene, the labels that sit on it, and a plain version if 3D is not available.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DeskData, DeskHandle, SheetData } from '../desk/scene'
import type { Slip, SortedPile } from '../desk/pile'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { lower, plural } from './kit'

export const SHOWN = 4 // rule stacks with a place of their own on the desk
const toSheet = (s: Slip): SheetData => ({ name: s.name, title: s.turn.item.title, code: s.turn.item.code, answer: s.turn.answer })

export type StackKey = MisId | 'rest' | 'right'
export function deskData(pile: SortedPile, students: number, words: string[]): DeskData {
  const own = pile.stacks.slice(0, SHOWN), more = pile.stacks.slice(SHOWN)
  const first = pile.stacks[0]
  const rest = [...more.flatMap((s) => s.slips), ...pile.loose]
  return {
    right: pile.right.map(toSheet),
    columns: [...own.map((s) => ({ key: s.id as string, sheets: s.slips.map(toSheet) })), ...(rest.length ? [{ key: 'rest', sheets: rest.map(toSheet) }] : [])],
    words,
    sortedWords: first ? [`${first.students.length} of ${students} students:`, lower(MIS_BY_ID[first.id].short)] : ['No wrong rule', 'stands out.'],
  }
}

export function Desk({ pile, students, words, sorted, onSorted, selected, onSelect, zoom, panel, children, busy }: {
  pile: SortedPile | null; students: number; words: string[]; sorted: boolean; onSorted: () => void
  selected: StackKey | null; onSelect: (k: StackKey) => void; zoom: boolean; panel?: ReactNode; children?: ReactNode; busy?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), side = useRef<HTMLDivElement>(null)
  const pileBtn = useRef<HTMLButtonElement>(null)
  const labels = useRef(new Map<string, HTMLElement>())
  const desk = useRef<DeskHandle | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading')
  const [moving, setMoving] = useState(false)
  const data = useMemo(() => (pile ? deskData(pile, students, words) : null), [pile, students, words.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const wasSorted = useRef(sorted)
  wasSorted.current = sorted

  useEffect(() => {
    if (!data || !canvas.current) return
    let dead = false
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const place = (hs: { key: string; x: number; y: number; w: number }[], p: { x: number; y: number; w: number; h: number }) => {
      for (const h of hs) { const el = labels.current.get(h.key); if (el) { el.style.transform = `translate(${h.x}px, ${h.y}px) translate(-50%, -100%)`; el.style.width = `${h.w * 1.24}px`; el.classList.toggle('slim', h.w * 1.24 < 145); el.style.visibility = h.x - h.w * 0.62 < -4 ? 'hidden' : '' } }
      const b = pileBtn.current
      if (b) { b.style.transform = `translate(${p.x}px, ${p.y}px)`; b.style.width = `${p.w}px`; b.style.height = `${p.h}px` }
    }
    const node = canvas.current
    import('../desk/scene').then(async ({ createDesk }) => {
      if (dead) return
      const h = await createDesk(node, data, place, reduce, !!node.closest('.is-home'))
      if (dead) { h.dispose(); return }
      desk.current = h
      if (wasSorted.current) h.setProgress(1)
      setState('ready')
    }).catch(() => { if (!dead) setState('flat') })
    const ro = new ResizeObserver(() => desk.current?.resize())
    ro.observe(stage.current!)
    return () => { dead = true; ro.disconnect(); desk.current?.dispose(); desk.current = null }
  }, [data])

  const hasPanel = !!panel
  useLayoutEffect(() => {
    const fit = () => { const s = side.current; const wide = innerWidth > 900; const home = !!stage.current?.closest('.is-home'); desk.current?.setInset(s && wide ? s.offsetWidth + 24 : 0, home ? (wide ? 24 : 70) : 0, wide ? 0 : 230) }
    fit(); addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [hasPanel, state])
  useEffect(() => { desk.current?.select(zoom && sorted && innerWidth > 900 ? selected : null) }, [zoom, selected, sorted, state])

  const run = () => {
    if (!desk.current) { onSorted(); return }
    setMoving(true)
    desk.current.play(1, () => { setMoving(false); onSorted() })
  }
  useEffect(() => { if (sorted && desk.current && desk.current.progress() < 1) desk.current.play(1) }, [sorted])

  // Push the pile sideways to sort it; letting go early puts it back.
  const drag = useRef<{ x: number; y: number; far: number } | null>(null)
  const down = (e: React.PointerEvent) => { if (sorted || moving || e.button) return; drag.current = { x: e.clientX, y: e.clientY, far: 0 }; (e.target as HTMLElement).setPointerCapture(e.pointerId) }
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; d.far = Math.max(d.far, Math.abs(e.clientX - d.x)); desk.current?.setProgress(Math.min(0.5, Math.abs(e.clientX - d.x) / 620)) }
  const up = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; drag.current = null; const dx = Math.abs(e.clientX - d.x); if (d.far < 6 || dx > 70) run(); else desk.current?.play(0) }

  const own = pile?.stacks.slice(0, SHOWN) ?? [], more = pile?.stacks.slice(SHOWN) ?? []
  const restN = pile ? pile.loose.length + more.reduce((n, s) => n + s.slips.length, 0) : 0
  const set = (k: string) => (el: HTMLElement | null) => { if (el) labels.current.set(k, el); else labels.current.delete(k) }
  const label = (k: StackKey, big: string, text: string) => (
    <button key={k} ref={set(k)} className="stack-label" aria-pressed={selected === k} onClick={() => onSelect(k)}><b>{big}</b><span>{text}</span></button>
  )
  const showLabels = sorted && !moving && pile

  return (
    <div className={`desk ${state} ${sorted ? 'sorted' : ''} ${hasPanel ? 'has-panel' : ''} ${moving ? 'moving' : ''}`}>
      <div className="stage" ref={stage}>
        {state !== 'flat' && <canvas ref={canvas} aria-hidden="true" />}
        <h1 className={state === 'ready' ? 'sr-only' : 'words'}>{(sorted && data ? data.sortedWords : words).map((w) => <span key={w}>{w} </span>)}</h1>
        {state === 'ready' && !sorted && !busy && <button ref={pileBtn} className="pile-hit" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={(e) => { if (e.detail === 0) run() }} aria-label="Sort the pile" />}
        {showLabels && (
          <div className="labels" role="group" aria-label="Stacks on the desk">
            {own.map((s) => label(s.id, plural(s.students.length, 'student'), MIS_BY_ID[s.id].short))}
            {restN > 0 && label('rest', plural(restN, 'answer'), more.length ? `${plural(more.length, 'smaller stack')}, or no clear rule` : 'Wrong, but no clear rule')}
            {pile!.right.length > 0 && label('right', plural(pile!.right.length, 'answer'), 'Right. No need to read these.')}
          </div>
        )}
        {!sorted && children && <div className="stage-foot">{typeof children === 'function' ? null : children}</div>}
        {!sorted && <div className="stage-go"><button className="btn main big" onClick={run} disabled={!pile || moving || state === 'loading'}>{moving ? 'Sorting…' : 'Sort it.'}</button></div>}
      </div>
      {panel && <aside className="desk-panel" ref={side}>{panel}</aside>}
    </div>
  )
}
