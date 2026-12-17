// Tree-walking interpreter for the Python subset in parser.ts.
// `mind` is a set of misconception switches. With an empty set this behaves
// like CPython (checked against python3 in tests); each switch rewires one
// rule the way a student holding that belief imagines it.

import { parse, type Expr, type Stmt, PySyntaxError } from './parser'
import type { MisId } from './misconceptions'

export type V =
  | { k: 'int'; v: number }
  | { k: 'float'; v: number }
  | { k: 'str'; v: string }
  | { k: 'bool'; v: boolean }
  | { k: 'none' }
  | { k: 'list'; items: V[]; id: number }
  | { k: 'tuple'; items: V[] }
  | { k: 'range'; start: number; stop: number; step: number }
  | { k: 'func'; def: Extract<Stmt, { k: 'def' }> }
  | { k: 'builtin'; name: string }
  | { k: 'method'; self: V; name: string; recv: Expr }

type Cell = { v: V } | { thunk: Expr; frame: Frame; snap: V; busy: boolean }
interface Frame {
  name: string
  vars: Map<string, Cell>
  refs: Map<string, { frame: Frame; name: string }>
}

export class PyErr extends Error {
  type: string
  line: number
  constructor(type: string, msg: string, line: number) {
    super(msg)
    this.type = type
    this.line = line
  }
}
class BreakSig {}
class ContinueSig {}
class ReturnSig {
  value: V
  constructor(v: V) { this.value = v }
}

export type SnapVal = { t: 'prim'; text: string; type: string } | { t: 'ref'; id: number; type: 'list' } | { t: 'link'; text: string; expr: string }
export interface Snapshot {
  line: number
  frames: { name: string; vars: { name: string; val: SnapVal }[] }[]
  heap: { id: number; items: SnapVal[] }[]
  out: string[]
}
export interface RunResult {
  out: string[]
  error: string | null
  timedOut: boolean
  trace: Snapshot[]
}

const NONE: V = { k: 'none' }
const TRUE: V = { k: 'bool', v: true }
const FALSE: V = { k: 'bool', v: false }
const int = (v: number): V => ({ k: 'int', v })
const bool = (b: boolean): V => (b ? TRUE : FALSE)

export function fmtFloat(x: number): string {
  if (Number.isNaN(x)) return 'nan'
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf'
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1)
  const s = String(x)
  return s.replace(/e\+?(-?)(\d)$/, 'e$10$2').replace('e+', 'e+')
}

export function str(v: V): string {
  switch (v.k) {
    case 'str': return v.v
    default: return repr(v)
  }
}
export function repr(v: V, seen: Set<number> = new Set()): string {
  switch (v.k) {
    case 'int': return String(v.v)
    case 'float': return fmtFloat(v.v)
    case 'str': return v.v.includes("'") && !v.v.includes('"') ? `"${v.v}"` : `'${v.v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
    case 'bool': return v.v ? 'True' : 'False'
    case 'none': return 'None'
    case 'list': {
      if (seen.has(v.id)) return '[...]'
      seen.add(v.id)
      const s = '[' + v.items.map((x) => repr(x, seen)).join(', ') + ']'
      seen.delete(v.id)
      return s
    }
    case 'tuple': return v.items.length === 1 ? `(${repr(v.items[0], seen)},)` : '(' + v.items.map((x) => repr(x, seen)).join(', ') + ')'
    case 'range': return v.step === 1 ? `range(${v.start}, ${v.stop})` : `range(${v.start}, ${v.stop}, ${v.step})`
    case 'func': return `<function ${v.def.name}>`
    case 'builtin': return `<built-in function ${v.name}>`
    case 'method': return `<method ${v.name}>`
  }
}
export function typeName(v: V): string {
  return v.k === 'func' || v.k === 'builtin' ? 'function' : v.k === 'none' ? 'NoneType' : v.k
}

function truthy(v: V): boolean {
  switch (v.k) {
    case 'int': case 'float': return v.v !== 0
    case 'str': return v.v.length > 0
    case 'bool': return v.v
    case 'none': return false
    case 'list': case 'tuple': return v.items.length > 0
    case 'range': return rangeLen(v) > 0
    default: return true
  }
}
function rangeLen(r: { start: number; stop: number; step: number }) {
  return Math.max(0, Math.ceil((r.stop - r.start) / r.step))
}
function isNum(v: V): v is { k: 'int' | 'float'; v: number } | { k: 'bool'; v: boolean } {
  return v.k === 'int' || v.k === 'float' || v.k === 'bool'
}
function numOf(v: V): number {
  if (v.k === 'bool') return v.v ? 1 : 0
  return (v as { v: number }).v
}
function eq(a: V, b: V): boolean {
  if (isNum(a) && isNum(b)) return numOf(a) === numOf(b)
  if (a.k === 'str' && b.k === 'str') return a.v === b.v
  if (a.k === 'none' && b.k === 'none') return true
  if ((a.k === 'list' && b.k === 'list') || (a.k === 'tuple' && b.k === 'tuple')) {
    return a.items.length === b.items.length && a.items.every((x, i) => eq(x, b.items[i]))
  }
  return a === b
}
function cmpVals(a: V, b: V, line: number): number {
  if (isNum(a) && isNum(b)) return numOf(a) - numOf(b)
  if (a.k === 'str' && b.k === 'str') return a.v < b.v ? -1 : a.v > b.v ? 1 : 0
  if ((a.k === 'list' && b.k === 'list') || (a.k === 'tuple' && b.k === 'tuple')) {
    for (let i = 0; i < Math.min(a.items.length, b.items.length); i++) {
      if (!eq(a.items[i], b.items[i])) return cmpVals(a.items[i], b.items[i], line)
    }
    return a.items.length - b.items.length
  }
  throw new PyErr('TypeError', `'<' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`, line)
}

const NUMERIC_RE = /^\s*-?\d+(\.\d+)?\s*$/

export interface RunOptions {
  mind?: Iterable<MisId>
  trace?: boolean
  maxSteps?: number
}

export function run(src: string, opts: RunOptions = {}): RunResult {
  let prog: Stmt[]
  try {
    prog = parse(src)
  } catch (e) {
    if (e instanceof PySyntaxError) return { out: [], error: `SyntaxError: ${e.message} (line ${e.line})`, timedOut: false, trace: [] }
    throw e
  }
  return new Interp(new Set(opts.mind ?? []), !!opts.trace, opts.maxSteps ?? 3000).exec(prog)
}

class Interp {
  mind: Set<MisId>
  tracing: boolean
  maxSteps: number
  steps = 0
  nextId = 1
  out: string[] = []
  outBuf = '' // pending text from print(..., end='')
  trace: Snapshot[] = []
  global: Frame = { name: 'global', vars: new Map(), refs: new Map() }
  stack: Frame[] = [this.global]
  constructor(mind: Set<MisId>, tracing: boolean, maxSteps: number) {
    this.mind = mind
    this.tracing = tracing
    this.maxSteps = maxSteps
  }
  has(m: MisId) { return this.mind.has(m) }
  get frame() { return this.stack[this.stack.length - 1] }

  exec(prog: Stmt[]): RunResult {
    let error: string | null = null
    let timedOut = false
    try {
      this.block(prog)
    } catch (e) {
      if (e instanceof PyErr) error = `${e.type}: ${e.message}`
      else if (e instanceof Timeout) timedOut = true
      else if (e instanceof ReturnSig) error = "SyntaxError: 'return' outside function"
      else if (e instanceof RangeError) error = 'RecursionError: maximum recursion depth exceeded'
      else throw e
    }
    if (this.outBuf) { this.out.push(this.outBuf); this.outBuf = '' }
    if (this.tracing) this.snap(-1)
    return { out: this.out, error, timedOut, trace: this.trace }
  }

  // ---------- tracing ----------
  snapVal(v: V, heap: Map<number, SnapVal[]>): SnapVal {
    if (v.k === 'list') {
      if (!heap.has(v.id)) {
        heap.set(v.id, [])
        heap.set(v.id, v.items.map((x) => this.snapVal(x, heap)))
      }
      return { t: 'ref', id: v.id, type: 'list' }
    }
    return { t: 'prim', text: repr(v), type: typeName(v) }
  }
  snap(line: number) {
    if (this.trace.length > 600) return
    const heap = new Map<number, SnapVal[]>()
    const frames = this.stack.map((f) => ({
      name: f.name,
      vars: [...f.vars.entries()]
        .filter(([, c]) => !('v' in c) || (c.v.k !== 'func' && c.v.k !== 'builtin'))
        .map(([name, c]) => ({
          name,
          val: 'thunk' in c ? ({ t: 'link', text: repr(this.readCell(c, line)), expr: exprText(c.thunk) } as SnapVal) : this.snapVal(c.v, heap),
        })),
    }))
    // with ONE_BIG_SCOPE every frame shares one table; show it once
    const seenMaps = new Set<Map<string, Cell>>()
    const uniq = frames.filter((_, i) => {
      const m = this.stack[i].vars
      if (seenMaps.has(m)) return false
      seenMaps.add(m)
      return true
    })
    const out = [...this.out]
    if (this.outBuf) out.push(this.outBuf)
    this.trace.push({ line, frames: uniq, heap: [...heap.entries()].map(([id, items]) => ({ id, items })), out })
  }

  // ---------- statements ----------
  block(body: Stmt[]) {
    for (const s of body) this.stmt(s)
  }

  stmt(s: Stmt) {
    if (++this.steps > this.maxSteps) throw new Timeout()
    if (this.tracing) this.snap(s.line)
    switch (s.k) {
      case 'expr': {
        const v = this.eval(s.e)
        // RETURN_SAVES_ARG: a bare call like double(x) writes its result back into x
        if (this.has('RETURN_SAVES_ARG') && s.e.k === 'call' && s.e.fn.k === 'name' && s.e.args[0]?.k === 'name' && v.k !== 'none') {
          const fv = this.lookup(s.e.fn.id, s.line)
          if (fv.k === 'func') this.assignName(s.e.args[0].id, v)
        }
        return
      }
      case 'assign': return this.assign(s.target, s.value, s.line)
      case 'aug': {
        const cur = this.eval(s.target)
        const val = this.binop(s.op, cur, this.eval(s.value), s.line, true)
        return this.store(s.target, val, s.line)
      }
      case 'if': {
        if (this.has('ELIF_ALL')) {
          let any = false
          for (const b of s.branches) {
            if (truthy(this.eval(b.test))) { any = true; this.block(b.body) }
          }
          if (!any && s.orelse) this.block(s.orelse)
          return
        }
        for (const b of s.branches) {
          if (truthy(this.eval(b.test))) return this.block(b.body)
        }
        if (s.orelse) this.block(s.orelse)
        return
      }
      case 'while': {
        while (truthy(this.eval(s.test))) {
          try {
            if (this.has('WHILE_WATCHES')) {
              let stop = false
              for (const b of s.body) {
                this.stmt(b)
                if (!truthy(this.eval(s.test))) { stop = true; break }
              }
              if (stop) break
            } else this.block(s.body)
          } catch (e) {
            if (e instanceof BreakSig) break
            if (e instanceof ContinueSig) continue
            throw e
          }
          if (++this.steps > this.maxSteps) throw new Timeout()
        }
        return
      }
      case 'for': {
        const iterV = this.eval(s.iter)
        const items = this.iterate(iterV, s.line)
        let broke = false
        for (const it of items) {
          this.store(s.target, it, s.line)
          try {
            this.block(s.body)
          } catch (e) {
            if (e instanceof BreakSig) { broke = true; break }
            if (e instanceof ContinueSig) continue
            throw e
          }
        }
        if (this.has('FOR_VAR_OVERSHOOTS') && !broke && iterV.k === 'range' && items.length && s.target.k === 'name') {
          this.store(s.target, int(numOf(items[items.length - 1]) + iterV.step), s.line)
        }
        return
      }
      case 'def':
        this.assignName(s.name, { k: 'func', def: s })
        return
      case 'return': {
        const v = s.e ? this.eval(s.e) : NONE
        if (this.has('RETURN_PRINTS') && v.k !== 'none') this.emit(str(v))
        throw new ReturnSig(v)
      }
      case 'pass': return
      case 'break': throw new BreakSig()
      case 'continue': throw new ContinueSig()
    }
  }

  emit(line: string) {
    this.out.push(this.outBuf + line)
    this.outBuf = ''
  }

  assign(target: Expr, valueE: Expr, line: number) {
    // SWAP_IN_ORDER: a, b = b, a done one pair at a time
    if (this.has('SWAP_IN_ORDER') && target.k === 'tuple' && valueE.k === 'tuple' && target.elts.length === valueE.elts.length) {
      target.elts.forEach((t, i) => this.store(t, this.eval(valueE.elts[i]), line))
      return
    }
    // ASSIGN_RIGHTWARD: a = b copies a into b
    if (this.has('ASSIGN_RIGHTWARD') && target.k === 'name' && valueE.k === 'name') {
      const v = this.lookup(target.id, line)
      this.assignName(valueE.id, v)
      return
    }
    let v = this.eval(valueE)
    // ALIAS_COPIES: b = a on a list hands b its own copy
    if (this.has('ALIAS_COPIES') && v.k === 'list' && valueE.k === 'name') v = { k: 'list', items: [...v.items], id: this.nextId++ }
    // LINKED_VARS: b = a + 1 keeps b tied to the expression
    if (this.has('LINKED_VARS') && target.k === 'name' && linkable(valueE) && namesIn(valueE).size > 0 && !namesIn(valueE).has(target.id)) {
      const f = this.writeFrame(target.id)
      f.vars.set(target.id, { thunk: valueE, frame: this.frame, snap: v, busy: false })
      this.propagateRef(f, target.id, v)
      return
    }
    this.store(target, v, line)
  }

  store(target: Expr, v: V, line: number) {
    if (target.k === 'name') return this.assignName(target.id, v)
    if (target.k === 'index') {
      const obj = this.eval(target.obj)
      const idx = this.eval(target.idx)
      if (obj.k !== 'list') throw new PyErr('TypeError', `'${typeName(obj)}' object does not support item assignment`, line)
      const i = this.normIndex(idx, obj.items.length, line)
      obj.items[i] = v
      return
    }
    if (target.k === 'tuple') {
      const items = this.iterate(v, line)
      if (items.length !== target.elts.length) throw new PyErr('ValueError', `expected ${target.elts.length} values to unpack, got ${items.length}`, line)
      target.elts.forEach((t, i) => this.store(t, items[i], line))
      return
    }
    throw new PyErr('SyntaxError', 'cannot assign', line)
  }

  writeFrame(_name: string): Frame {
    return this.frame
  }

  assignName(name: string, v: V) {
    const f = this.writeFrame(name)
    f.vars.set(name, { v })
    this.propagateRef(f, name, v)
  }

  // PARAM_BY_REF: writes to a parameter also land in the caller's variable
  propagateRef(f: Frame, name: string, v: V) {
    const r = f.refs.get(name)
    if (r) {
      r.frame.vars.set(r.name, { v })
      this.propagateRef(r.frame, r.name, v)
    }
  }

  readCell(c: Cell, line: number): V {
    if ('v' in c) return c.v
    if (c.busy) return c.snap
    c.busy = true
    const saved = this.stack
    try {
      this.stack = c.frame === this.global ? [this.global] : [this.global, c.frame]
      const v = this.eval(c.thunk)
      c.snap = v
      return v
    } catch (e) {
      if (e instanceof PyErr) return c.snap
      throw e
    } finally {
      this.stack = saved
      c.busy = false
      void line
    }
  }

  lookup(name: string, line: number): V {
    const f = this.frame
    const c = f.vars.get(name) ?? this.global.vars.get(name)
    if (c) return this.readCell(c, line)
    if (BUILTINS.has(name)) return { k: 'builtin', name }
    throw new PyErr('NameError', `name '${name}' is not defined`, line)
  }

  iterate(v: V, line: number): V[] {
    if (v.k === 'list' || v.k === 'tuple') return [...v.items]
    if (v.k === 'str') return [...v.v].map((c) => ({ k: 'str', v: c }) as V)
    if (v.k === 'range') {
      const n = rangeLen(v)
      if (n > 100000) throw new Timeout()
      return Array.from({ length: n }, (_, i) => int(v.start + i * v.step))
    }
    throw new PyErr('TypeError', `'${typeName(v)}' object is not iterable`, line)
  }

  normIndex(idx: V, len: number, line: number): number {
    if (idx.k !== 'int' && idx.k !== 'bool') throw new PyErr('TypeError', 'indices must be integers', line)
    let i = numOf(idx)
    if (this.has('INDEX_FROM_ONE') && i >= 0) {
      if (i === 0) throw new PyErr('IndexError', 'index out of range', line)
      i -= 1
    }
    if (i < 0) i += len
    if (i < 0 || i >= len) throw new PyErr('IndexError', 'index out of range', line)
    return i
  }

  // ---------- expressions ----------
  eval(e: Expr): V {
    switch (e.k) {
      case 'num': return e.float ? { k: 'float', v: e.v } : int(e.v)
      case 'str': return { k: 'str', v: e.v }
      case 'const': return e.v === 'True' ? TRUE : e.v === 'False' ? FALSE : NONE
      case 'name': return this.lookup(e.id, e.line)
      case 'list': return { k: 'list', items: e.elts.map((x) => this.eval(x)), id: this.nextId++ }
      case 'tuple': return { k: 'tuple', items: e.elts.map((x) => this.eval(x)) }
      case 'bin': return this.binop(e.op, this.eval(e.l), this.eval(e.r), e.line, false)
      case 'unary': {
        const v = this.eval(e.e)
        if (e.op === 'not') return bool(!truthy(v))
        if (!isNum(v)) throw new PyErr('TypeError', `bad operand type for unary ${e.op}: '${typeName(v)}'`, e.line)
        const n = e.op === '-' ? -numOf(v) : numOf(v)
        return v.k === 'float' ? { k: 'float', v: n } : int(n)
      }
      case 'boolop': {
        const l = this.eval(e.l)
        if (e.op === 'and') return truthy(l) ? this.eval(e.r) : l
        if (truthy(l)) return l
        // OR_DISTRIBUTES: x == a or b  ->  x == a or x == b
        if (this.has('OR_DISTRIBUTES') && e.l.k === 'cmp' && e.l.ops.length === 1 && e.l.ops[0] === '==' && (e.r.k === 'num' || e.r.k === 'str')) {
          return bool(eq(this.eval(e.l.left), this.eval(e.r)))
        }
        return this.eval(e.r)
      }
      case 'cmp': {
        let left = this.eval(e.left)
        for (let i = 0; i < e.ops.length; i++) {
          const right = this.eval(e.rest[i])
          if (!this.compare(e.ops[i], left, right, e.line)) return FALSE
          left = right
        }
        return TRUE
      }
      case 'call': return this.call(e)
      case 'attr': {
        const obj = this.eval(e.obj)
        return { k: 'method', self: obj, name: e.name, recv: e.obj }
      }
      case 'index': {
        const obj = this.eval(e.obj)
        const idx = this.eval(e.idx)
        if (obj.k === 'list' || obj.k === 'tuple') return obj.items[this.normIndex(idx, obj.items.length, e.line)]
        if (obj.k === 'str') return { k: 'str', v: obj.v[this.normIndex(idx, obj.v.length, e.line)] }
        throw new PyErr('TypeError', `'${typeName(obj)}' object is not subscriptable`, e.line)
      }
      case 'slice': {
        const obj = this.eval(e.obj)
        const len = obj.k === 'str' ? obj.v.length : obj.k === 'list' || obj.k === 'tuple' ? obj.items.length : -1
        if (len < 0) throw new PyErr('TypeError', `'${typeName(obj)}' object is not subscriptable`, e.line)
        const clamp = (x: number) => Math.max(0, Math.min(len, x < 0 ? x + len : x))
        const lo = e.lo ? clamp(numOf(this.eval(e.lo))) : 0
        const hi = e.hi ? clamp(numOf(this.eval(e.hi))) : len
        if (obj.k === 'str') return { k: 'str', v: obj.v.slice(lo, hi) }
        if (obj.k === 'tuple') return { k: 'tuple', items: obj.items.slice(lo, hi) }
        return { k: 'list', items: (obj as { items: V[] }).items.slice(lo, hi), id: this.nextId++ }
      }
    }
  }

  compare(op: string, a: V, b: V, line: number): boolean {
    switch (op) {
      case '==': return eq(a, b)
      case '!=': return !eq(a, b)
      case '<': return cmpVals(a, b, line) < 0
      case '>': return cmpVals(a, b, line) > 0
      case '<=': return cmpVals(a, b, line) <= 0
      case '>=': return cmpVals(a, b, line) >= 0
      case 'in': case 'not in': {
        let r: boolean
        if (b.k === 'str' && a.k === 'str') r = b.v.includes(a.v)
        else if (b.k === 'list' || b.k === 'tuple' || b.k === 'range') r = this.iterate(b, line).some((x) => eq(x, a))
        else throw new PyErr('TypeError', `argument of type '${typeName(b)}' is not iterable`, line)
        return op === 'in' ? r : !r
      }
    }
    throw new PyErr('SyntaxError', `unknown operator ${op}`, line)
  }

  binop(op: string, a: V, b: V, line: number, inPlace: boolean): V {
    if (isNum(a) && isNum(b)) {
      const x = numOf(a), y = numOf(b)
      const isF = a.k === 'float' || b.k === 'float'
      const mk = (n: number): V => (isF ? { k: 'float', v: n } : int(n))
      switch (op) {
        case '+': return mk(x + y)
        case '-': return mk(x - y)
        case '*': return mk(x * y)
        case '/':
          if (y === 0) throw new PyErr('ZeroDivisionError', 'division by zero', line)
          // INT_DIVISION: whole / whole stays whole
          if (this.has('INT_DIVISION') && !isF) return int(Math.trunc(x / y))
          return { k: 'float', v: x / y }
        case '//':
          if (y === 0) throw new PyErr('ZeroDivisionError', 'integer division or modulo by zero', line)
          return mk(Math.floor(x / y))
        case '%':
          if (y === 0) throw new PyErr('ZeroDivisionError', 'integer modulo by zero', line)
          return mk(((x % y) + y) % y)
        case '**': return y < 0 && !isF ? { k: 'float', v: x ** y } : mk(x ** y)
      }
    }
    if (op === '+' && a.k === 'str' && b.k === 'str') {
      // NUMERIC_STRINGS: "3" + "4" adds like numbers
      if (this.has('NUMERIC_STRINGS') && NUMERIC_RE.test(a.v) && NUMERIC_RE.test(b.v)) {
        const s = Number(a.v) + Number(b.v)
        return a.v.includes('.') || b.v.includes('.') ? { k: 'float', v: s } : int(s)
      }
      return { k: 'str', v: a.v + b.v }
    }
    if (op === '+' && a.k === 'list' && b.k === 'list') {
      if (inPlace) { a.items.push(...b.items); return a }
      return { k: 'list', items: [...a.items, ...b.items], id: this.nextId++ }
    }
    if (op === '+' && a.k === 'list' && inPlace && (b.k === 'tuple' || b.k === 'str')) {
      a.items.push(...this.iterate(b, line))
      return a
    }
    if (op === '+' && a.k === 'tuple' && b.k === 'tuple') return { k: 'tuple', items: [...a.items, ...b.items] }
    if (op === '*') {
      const [s, n] = a.k === 'int' || a.k === 'bool' ? [b, a] : [a, b]
      if ((n.k === 'int' || n.k === 'bool') && (s.k === 'str' || s.k === 'list')) {
        const times = Math.max(0, numOf(n))
        if (s.k === 'str') return { k: 'str', v: s.v.repeat(times) }
        const items: V[] = []
        for (let i = 0; i < times; i++) items.push(...s.items)
        return { k: 'list', items, id: this.nextId++ }
      }
    }
    if (op === '%' && a.k === 'str') throw new PyErr('TypeError', 'string formatting is not supported here', line)
    throw new PyErr('TypeError', `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`, line)
  }

  call(e: Extract<Expr, { k: 'call' }>): V {
    const fn = this.eval(e.fn)
    const args = e.args.map((a) => this.eval(a))
    const kw = Object.fromEntries(e.kwargs.map((k) => [k.name, this.eval(k.value)]))
    if (fn.k === 'builtin') return this.builtin(fn.name, args, kw, e.line)
    if (fn.k === 'method') return this.method(fn, args, e.line)
    if (fn.k === 'func') {
      const d = fn.def
      if (args.length !== d.params.length) throw new PyErr('TypeError', `${d.name}() takes ${d.params.length} positional arguments but ${args.length} were given`, e.line)
      const caller = this.frame
      const big = this.has('ONE_BIG_SCOPE')
      const f: Frame = { name: d.name, vars: big ? this.global.vars : new Map(), refs: big ? this.global.refs : new Map() }
      d.params.forEach((p, i) => {
        let v = args[i]
        // ARG_COPIES_LIST: the function receives its own copy
        if (this.has('ARG_COPIES_LIST') && v.k === 'list') v = { k: 'list', items: [...v.items], id: this.nextId++ }
        f.vars.set(p, { v })
        const a = e.args[i]
        if (this.has('PARAM_BY_REF') && a.k === 'name' && !(big && a.id === p)) f.refs.set(p, { frame: caller, name: a.id })
      })
      if (this.stack.length > 60) throw new PyErr('RecursionError', 'maximum recursion depth exceeded', e.line)
      this.stack.push(f)
      try {
        this.block(d.body)
        return NONE
      } catch (sig) {
        if (sig instanceof ReturnSig) return sig.value
        throw sig
      } finally {
        this.stack.pop()
        if (big) d.params.forEach((p) => this.global.refs.delete(p))
      }
    }
    throw new PyErr('TypeError', `'${typeName(fn)}' object is not callable`, e.line)
  }

  builtin(name: string, args: V[], kw: Record<string, V>, line: number): V {
    const need = (n: number) => {
      if (args.length < n) throw new PyErr('TypeError', `${name}() missing arguments`, line)
    }
    switch (name) {
      case 'print': {
        const sep = kw.sep ? str(kw.sep) : ' '
        const end = kw.end ? str(kw.end) : '\n'
        const text = this.outBuf + args.map(str).join(sep) + end
        const parts = text.split('\n')
        this.outBuf = parts.pop()!
        this.out.push(...parts)
        return NONE
      }
      case 'len': {
        need(1)
        const v = args[0]
        if (v.k === 'str') return int(v.v.length)
        if (v.k === 'list' || v.k === 'tuple') return int(v.items.length)
        if (v.k === 'range') return int(rangeLen(v))
        throw new PyErr('TypeError', `object of type '${typeName(v)}' has no len()`, line)
      }
      case 'range': {
        need(1)
        const n = args.map((a) => {
          if (a.k !== 'int' && a.k !== 'bool') throw new PyErr('TypeError', `'${typeName(a)}' object cannot be interpreted as an integer`, line)
          return numOf(a)
        })
        let [start, stop, step] = n.length === 1 ? [0, n[0], 1] : [n[0], n[1], n[2] ?? 1]
        if (step === 0) throw new PyErr('ValueError', 'range() arg 3 must not be zero', line)
        // RANGE_FROM_ONE: range(n) is 1..n
        if (this.has('RANGE_FROM_ONE') && n.length === 1) { start = 1; stop = n[0] + 1 }
        // RANGE_INCLUSIVE: the end value is included
        else if (this.has('RANGE_INCLUSIVE')) stop += Math.sign(step)
        return { k: 'range', start, stop, step }
      }
      case 'str': return { k: 'str', v: args.length ? str(args[0]) : '' }
      case 'int': {
        need(1)
        const v = args[0]
        if (v.k === 'str') {
          if (!/^\s*[-+]?\d+\s*$/.test(v.v)) throw new PyErr('ValueError', `invalid literal for int() with base 10: '${v.v}'`, line)
          return int(parseInt(v.v, 10))
        }
        if (isNum(v)) return int(Math.trunc(numOf(v)))
        throw new PyErr('TypeError', 'int() argument must be a string or a number', line)
      }
      case 'float': {
        need(1)
        const v = args[0]
        if (v.k === 'str') {
          const x = Number(v.v)
          if (v.v.trim() === '' || Number.isNaN(x)) throw new PyErr('ValueError', `could not convert string to float: '${v.v}'`, line)
          return { k: 'float', v: x }
        }
        if (isNum(v)) return { k: 'float', v: numOf(v) }
        throw new PyErr('TypeError', 'float() argument must be a string or a number', line)
      }
      case 'bool': return bool(args.length ? truthy(args[0]) : false)
      case 'abs': {
        need(1)
        const v = args[0]
        if (!isNum(v)) throw new PyErr('TypeError', 'bad operand type for abs()', line)
        return v.k === 'float' ? { k: 'float', v: Math.abs(v.v) } : int(Math.abs(numOf(v)))
      }
      case 'max': case 'min': case 'sum': {
        need(1)
        const items = args.length === 1 ? this.iterate(args[0], line) : args
        if (name === 'sum') return items.reduce((acc, x) => this.binop('+', acc, x, line, false), int(0) as V)
        if (!items.length) throw new PyErr('ValueError', `${name}() arg is an empty sequence`, line)
        return items.reduce((best, x) => {
          const c = cmpVals(x, best, line)
          return (name === 'max' ? c > 0 : c < 0) ? x : best
        })
      }
      case 'list': return { k: 'list', items: args.length ? this.iterate(args[0], line) : [], id: this.nextId++ }
      case 'round': {
        need(1)
        const x = numOf(args[0])
        if (args.length > 1) {
          const d = numOf(args[1])
          return { k: 'float', v: Number(x.toFixed(d)) }
        }
        const r = Math.round(x)
        return int(Math.abs(x % 1) === 0.5 ? (r % 2 === 0 ? r : r - 1) : r)
      }
      case 'type': {
        need(1)
        return { k: 'str', v: `<class '${typeName(args[0])}'>` }
      }
    }
    throw new PyErr('NameError', `name '${name}' is not defined`, line)
  }

  method(m: Extract<V, { k: 'method' }>, args: V[], line: number): V {
    const s = m.self
    if (s.k === 'list') {
      switch (m.name) {
        case 'append':
          s.items.push(args[0])
          // APPEND_RETURNS: append hands back the (now longer) list
          return this.has('APPEND_RETURNS') ? s : NONE
        case 'pop': {
          if (!s.items.length) throw new PyErr('IndexError', 'pop from empty list', line)
          const i = args.length ? this.normIndex(args[0], s.items.length, line) : s.items.length - 1
          return s.items.splice(i, 1)[0]
        }
        case 'insert': {
          let i = numOf(args[0])
          if (i < 0) i = Math.max(0, s.items.length + i)
          s.items.splice(Math.min(i, s.items.length), 0, args[1])
          return NONE
        }
        case 'remove': {
          const i = s.items.findIndex((x) => eq(x, args[0]))
          if (i < 0) throw new PyErr('ValueError', 'list.remove(x): x not in list', line)
          s.items.splice(i, 1)
          return NONE
        }
        case 'index': {
          const i = s.items.findIndex((x) => eq(x, args[0]))
          if (i < 0) throw new PyErr('ValueError', `${repr(args[0])} is not in list`, line)
          return int(this.has('INDEX_FROM_ONE') ? i + 1 : i)
        }
        case 'count': return int(s.items.filter((x) => eq(x, args[0])).length)
        case 'sort': s.items.sort((a, b) => cmpVals(a, b, line)); return NONE
        case 'reverse': s.items.reverse(); return NONE
        case 'copy': return { k: 'list', items: [...s.items], id: this.nextId++ }
        case 'extend': s.items.push(...this.iterate(args[0], line)); return NONE
      }
    }
    if (s.k === 'str') {
      let r: V | null = null
      switch (m.name) {
        case 'upper': r = { k: 'str', v: s.v.toUpperCase() }; break
        case 'lower': r = { k: 'str', v: s.v.toLowerCase() }; break
        case 'strip': r = { k: 'str', v: s.v.trim() }; break
        case 'title': r = { k: 'str', v: s.v.replace(/\b[a-z]/g, (c) => c.toUpperCase()) }; break
        case 'capitalize': r = { k: 'str', v: s.v.charAt(0).toUpperCase() + s.v.slice(1).toLowerCase() }; break
        case 'replace': r = { k: 'str', v: s.v.split(str(args[0])).join(str(args[1])) }; break
        case 'count': return int(s.v.split(str(args[0])).length - 1)
        case 'find': return int(s.v.indexOf(str(args[0])))
        case 'startswith': return bool(s.v.startsWith(str(args[0])))
        case 'endswith': return bool(s.v.endsWith(str(args[0])))
        case 'isdigit': return bool(/^\d+$/.test(s.v))
        case 'split': {
          const parts = args.length ? s.v.split(str(args[0])) : s.v.trim().split(/\s+/).filter(Boolean)
          return { k: 'list', items: parts.map((p) => ({ k: 'str', v: p }) as V), id: this.nextId++ }
        }
        case 'join': return { k: 'str', v: this.iterate(args[0], line).map(str).join(s.v) }
      }
      if (r) {
        // STR_MUTABLE: the method rewrites the variable it was called on
        if (this.has('STR_MUTABLE') && m.recv.k === 'name') this.assignName(m.recv.id, r)
        return r
      }
    }
    throw new PyErr('AttributeError', `'${typeName(s)}' object has no attribute '${m.name}'`, line)
  }
}

class Timeout {}

const BUILTINS = new Set(['print', 'len', 'range', 'str', 'int', 'float', 'bool', 'abs', 'max', 'min', 'sum', 'list', 'round', 'type'])

function linkable(e: Expr): boolean {
  switch (e.k) {
    case 'name': case 'num': case 'str': return true
    case 'bin': return linkable(e.l) && linkable(e.r)
    case 'unary': return e.op !== 'not' && linkable(e.e)
    default: return false
  }
}
export function namesIn(e: Expr, acc: Set<string> = new Set()): Set<string> {
  switch (e.k) {
    case 'name': acc.add(e.id); break
    case 'bin': namesIn(e.l, acc); namesIn(e.r, acc); break
    case 'unary': namesIn(e.e, acc); break
    case 'boolop': namesIn(e.l, acc); namesIn(e.r, acc); break
    case 'cmp': namesIn(e.left, acc); e.rest.forEach((x) => namesIn(x, acc)); break
    case 'call': namesIn(e.fn, acc); e.args.forEach((x) => namesIn(x, acc)); break
    case 'list': case 'tuple': e.elts.forEach((x) => namesIn(x, acc)); break
    case 'attr': namesIn(e.obj, acc); break
    case 'index': namesIn(e.obj, acc); namesIn(e.idx, acc); break
    default: break
  }
  return acc
}

export function exprText(e: Expr): string {
  switch (e.k) {
    case 'num': return String(e.v)
    case 'str': return JSON.stringify(e.v)
    case 'const': return e.v
    case 'name': return e.id
    case 'bin': return `${exprText(e.l)} ${e.op} ${exprText(e.r)}`
    case 'unary': return e.op === 'not' ? `not ${exprText(e.e)}` : `${e.op}${exprText(e.e)}`
    default: return '…'
  }
}
