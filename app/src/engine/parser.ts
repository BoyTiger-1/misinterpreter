// A small Python subset: tokenizer + recursive-descent parser.
// Covers what intro-course tracing questions use: ints/floats/strings/bools/None,
// lists, tuples, slicing, arithmetic, comparisons, and/or/not, if/elif/else,
// while, for, def/return, break/continue/pass, method calls.

export type Tok = { t: 'name' | 'num' | 'str' | 'op' | 'nl' | 'indent' | 'dedent' | 'eof'; v: string; line: number }

export class PySyntaxError extends Error {
  line: number
  constructor(msg: string, line: number) {
    super(msg)
    this.line = line
  }
}

const OPS3 = ['**=', '//=']
const OPS2 = ['==', '!=', '<=', '>=', '//', '**', '+=', '-=', '*=', '/=', '%=']
const OPS1 = '+-*/%<>=()[]{},:.'

export function tokenize(src: string): Tok[] {
  const toks: Tok[] = []
  const lines = src.replace(/\t/g, '    ').split('\n')
  const indents = [0]
  let depth = 0
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li]
    const lineNo = li + 1
    let i = 0
    if (depth === 0) {
      const stripped = raw.trim()
      if (stripped === '' || stripped.startsWith('#')) continue
      let col = 0
      while (raw[col] === ' ') col++
      if (col > indents[indents.length - 1]) {
        indents.push(col)
        toks.push({ t: 'indent', v: '', line: lineNo })
      } else {
        while (col < indents[indents.length - 1]) {
          indents.pop()
          toks.push({ t: 'dedent', v: '', line: lineNo })
        }
        if (col !== indents[indents.length - 1]) throw new PySyntaxError('inconsistent indentation', lineNo)
      }
      i = col
    }
    while (i < raw.length) {
      const c = raw[i]
      if (c === ' ') { i++; continue }
      if (c === '#') break
      if (/[A-Za-z_]/.test(c)) {
        let j = i
        while (j < raw.length && /[A-Za-z0-9_]/.test(raw[j])) j++
        toks.push({ t: 'name', v: raw.slice(i, j), line: lineNo })
        i = j
        continue
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(raw[i + 1] ?? ''))) {
        let j = i
        while (j < raw.length && /[0-9._]/.test(raw[j])) j++
        toks.push({ t: 'num', v: raw.slice(i, j).replace(/_/g, ''), line: lineNo })
        i = j
        continue
      }
      if (c === '"' || c === "'") {
        let j = i + 1
        let s = ''
        while (j < raw.length && raw[j] !== c) {
          if (raw[j] === '\\') {
            const n = raw[j + 1]
            s += n === 'n' ? '\n' : n === 't' ? '\t' : n
            j += 2
          } else s += raw[j++]
        }
        if (j >= raw.length) throw new PySyntaxError('unterminated string', lineNo)
        toks.push({ t: 'str', v: s, line: lineNo })
        i = j + 1
        continue
      }
      const three = raw.slice(i, i + 3)
      const two = raw.slice(i, i + 2)
      if (OPS3.includes(three)) { toks.push({ t: 'op', v: three, line: lineNo }); i += 3; continue }
      if (OPS2.includes(two)) { toks.push({ t: 'op', v: two, line: lineNo }); i += 2; continue }
      if (OPS1.includes(c)) {
        if ('([{'.includes(c)) depth++
        if (')]}'.includes(c)) depth = Math.max(0, depth - 1)
        toks.push({ t: 'op', v: c, line: lineNo })
        i++
        continue
      }
      throw new PySyntaxError(`unexpected character '${c}'`, lineNo)
    }
    if (depth === 0 && toks.length && toks[toks.length - 1].t !== 'nl') toks.push({ t: 'nl', v: '', line: lineNo })
  }
  const last = lines.length
  while (indents.length > 1) { indents.pop(); toks.push({ t: 'dedent', v: '', line: last }) }
  toks.push({ t: 'eof', v: '', line: last })
  return toks
}

export type Expr =
  | { k: 'num'; v: number; float: boolean; line: number }
  | { k: 'str'; v: string; line: number }
  | { k: 'const'; v: 'True' | 'False' | 'None'; line: number }
  | { k: 'name'; id: string; line: number }
  | { k: 'list'; elts: Expr[]; line: number }
  | { k: 'tuple'; elts: Expr[]; line: number }
  | { k: 'bin'; op: string; l: Expr; r: Expr; line: number }
  | { k: 'unary'; op: '-' | '+' | 'not'; e: Expr; line: number }
  | { k: 'boolop'; op: 'and' | 'or'; l: Expr; r: Expr; line: number }
  | { k: 'cmp'; ops: string[]; left: Expr; rest: Expr[]; line: number }
  | { k: 'call'; fn: Expr; args: Expr[]; kwargs: { name: string; value: Expr }[]; line: number }
  | { k: 'attr'; obj: Expr; name: string; line: number }
  | { k: 'index'; obj: Expr; idx: Expr; line: number }
  | { k: 'slice'; obj: Expr; lo: Expr | null; hi: Expr | null; line: number }

export type Stmt =
  | { k: 'expr'; e: Expr; line: number }
  | { k: 'assign'; target: Expr; value: Expr; line: number }
  | { k: 'aug'; target: Expr; op: string; value: Expr; line: number }
  | { k: 'if'; branches: { test: Expr; body: Stmt[]; line: number }[]; orelse: Stmt[] | null; line: number }
  | { k: 'while'; test: Expr; body: Stmt[]; line: number }
  | { k: 'for'; target: Expr; iter: Expr; body: Stmt[]; line: number }
  | { k: 'def'; name: string; params: string[]; body: Stmt[]; line: number }
  | { k: 'return'; e: Expr | null; line: number }
  | { k: 'pass' | 'break' | 'continue'; line: number }

export function parse(src: string): Stmt[] {
  const toks = tokenize(src)
  let p = 0
  const peek = () => toks[p]
  const next = () => toks[p++]
  const isOp = (v: string) => toks[p].t === 'op' && toks[p].v === v
  const isName = (v: string) => toks[p].t === 'name' && toks[p].v === v
  const expectOp = (v: string) => {
    if (!isOp(v)) throw new PySyntaxError(`expected '${v}'`, peek().line)
    return next()
  }
  const expectNl = () => {
    if (peek().t === 'nl') { next(); return }
    if (peek().t === 'eof' || peek().t === 'dedent') return
    throw new PySyntaxError('expected end of line', peek().line)
  }

  function block(): Stmt[] {
    expectOp(':')
    if (peek().t !== 'nl') {
      // single-line body: `if x: y = 1`
      const s = simple()
      expectNl()
      return [s]
    }
    next()
    if (peek().t !== 'indent') throw new PySyntaxError('expected an indented block', peek().line)
    next()
    const body: Stmt[] = []
    while (peek().t !== 'dedent' && peek().t !== 'eof') body.push(statement())
    if (peek().t === 'dedent') next()
    return body
  }

  function statement(): Stmt {
    const tk = peek()
    if (tk.t === 'name') {
      if (tk.v === 'if') {
        next()
        const branches = [{ test: expr(), body: [] as Stmt[], line: tk.line }]
        branches[0].body = block()
        let orelse: Stmt[] | null = null
        while (isName('elif')) {
          const l = next().line
          const test = expr()
          branches.push({ test, body: block(), line: l })
        }
        if (isName('else')) { next(); orelse = block() }
        return { k: 'if', branches, orelse, line: tk.line }
      }
      if (tk.v === 'while') { next(); const test = expr(); return { k: 'while', test, body: block(), line: tk.line } }
      if (tk.v === 'for') {
        next()
        const target = targetList()
        if (!isName('in')) throw new PySyntaxError("expected 'in'", peek().line)
        next()
        const iter = exprList()
        return { k: 'for', target, iter, body: block(), line: tk.line }
      }
      if (tk.v === 'def') {
        next()
        const name = next()
        if (name.t !== 'name') throw new PySyntaxError('expected function name', name.line)
        expectOp('(')
        const params: string[] = []
        while (!isOp(')')) {
          const pn = next()
          if (pn.t !== 'name') throw new PySyntaxError('expected parameter name', pn.line)
          params.push(pn.v)
          if (isOp(',')) next()
        }
        expectOp(')')
        return { k: 'def', name: name.v, params, body: block(), line: tk.line }
      }
    }
    const s = simple()
    expectNl()
    return s
  }

  function simple(): Stmt {
    const tk = peek()
    if (tk.t === 'name') {
      if (tk.v === 'pass' || tk.v === 'break' || tk.v === 'continue') { next(); return { k: tk.v, line: tk.line } }
      if (tk.v === 'return') {
        next()
        const e = peek().t === 'nl' || peek().t === 'eof' ? null : exprList()
        return { k: 'return', e, line: tk.line }
      }
    }
    const e = exprList()
    if (isOp('=')) {
      next()
      const value = exprList()
      if (isOp('=')) throw new PySyntaxError('chained assignment is not supported', tk.line)
      checkTarget(e)
      return { k: 'assign', target: e, value, line: tk.line }
    }
    if (peek().t === 'op' && ['+=', '-=', '*=', '/=', '//=', '%=', '**='].includes(peek().v)) {
      const op = next().v.slice(0, -1)
      checkTarget(e)
      return { k: 'aug', target: e, op, value: exprList(), line: tk.line }
    }
    return { k: 'expr', e, line: tk.line }
  }

  function checkTarget(e: Expr) {
    if (e.k === 'name' || e.k === 'index') return
    if (e.k === 'tuple') { e.elts.forEach(checkTarget); return }
    throw new PySyntaxError('cannot assign to this', e.line)
  }

  function targetList(): Expr {
    const first = postfix()
    if (!isOp(',')) return first
    const elts = [first]
    while (isOp(',')) { next(); elts.push(postfix()) }
    return { k: 'tuple', elts, line: first.line }
  }

  function exprList(): Expr {
    const first = expr()
    if (!isOp(',')) return first
    const elts = [first]
    while (isOp(',')) {
      next()
      if (peek().t === 'nl' || isOp('=') || isOp(')')) break
      elts.push(expr())
    }
    return { k: 'tuple', elts, line: first.line }
  }

  function expr(): Expr { return orExpr() }
  function orExpr(): Expr {
    let l = andExpr()
    while (isName('or')) { const line = next().line; l = { k: 'boolop', op: 'or', l, r: andExpr(), line } }
    return l
  }
  function andExpr(): Expr {
    let l = notExpr()
    while (isName('and')) { const line = next().line; l = { k: 'boolop', op: 'and', l, r: notExpr(), line } }
    return l
  }
  function notExpr(): Expr {
    if (isName('not')) { const line = next().line; return { k: 'unary', op: 'not', e: notExpr(), line } }
    return comparison()
  }
  function comparison(): Expr {
    const left = arith()
    const ops: string[] = []
    const rest: Expr[] = []
    for (;;) {
      const tk = peek()
      if (tk.t === 'op' && ['==', '!=', '<', '>', '<=', '>='].includes(tk.v)) { next(); ops.push(tk.v) }
      else if (isName('in')) { next(); ops.push('in') }
      else if (isName('not') && toks[p + 1]?.v === 'in') { next(); next(); ops.push('not in') }
      else break
      rest.push(arith())
    }
    return ops.length ? { k: 'cmp', ops, left, rest, line: left.line } : left
  }
  function arith(): Expr {
    let l = term()
    while (isOp('+') || isOp('-')) { const op = next().v; l = { k: 'bin', op, l, r: term(), line: l.line } }
    return l
  }
  function term(): Expr {
    let l = unary()
    while (isOp('*') || isOp('/') || isOp('//') || isOp('%')) { const op = next().v; l = { k: 'bin', op, l, r: unary(), line: l.line } }
    return l
  }
  function unary(): Expr {
    if (isOp('-') || isOp('+')) { const tk = next(); return { k: 'unary', op: tk.v as '-' | '+', e: unary(), line: tk.line } }
    return power()
  }
  function power(): Expr {
    const base = postfix()
    if (isOp('**')) { next(); return { k: 'bin', op: '**', l: base, r: unary(), line: base.line } }
    return base
  }
  function postfix(): Expr {
    let e = atom()
    for (;;) {
      if (isOp('(')) {
        next()
        const args: Expr[] = []
        const kwargs: { name: string; value: Expr }[] = []
        while (!isOp(')')) {
          if (peek().t === 'name' && toks[p + 1]?.t === 'op' && toks[p + 1].v === '=') {
            const name = next().v
            next()
            kwargs.push({ name, value: expr() })
          } else args.push(expr())
          if (isOp(',')) next(); else break
        }
        expectOp(')')
        e = { k: 'call', fn: e, args, kwargs, line: e.line }
      } else if (isOp('[')) {
        next()
        let lo: Expr | null = null
        if (!isOp(':')) lo = expr()
        if (isOp(':')) {
          next()
          const hi = isOp(']') ? null : expr()
          expectOp(']')
          e = { k: 'slice', obj: e, lo, hi, line: e.line }
        } else {
          expectOp(']')
          e = { k: 'index', obj: e, idx: lo!, line: e.line }
        }
      } else if (isOp('.')) {
        next()
        const n = next()
        if (n.t !== 'name') throw new PySyntaxError('expected attribute name', n.line)
        e = { k: 'attr', obj: e, name: n.v, line: e.line }
      } else return e
    }
  }
  function atom(): Expr {
    const tk = next()
    if (tk.t === 'num') {
      const float = /[.eE]/.test(tk.v)
      return { k: 'num', v: Number(tk.v), float, line: tk.line }
    }
    if (tk.t === 'str') {
      let v = tk.v
      while (peek().t === 'str') v += next().v
      return { k: 'str', v, line: tk.line }
    }
    if (tk.t === 'name') {
      if (tk.v === 'True' || tk.v === 'False' || tk.v === 'None') return { k: 'const', v: tk.v, line: tk.line }
      return { k: 'name', id: tk.v, line: tk.line }
    }
    if (tk.t === 'op' && tk.v === '(') {
      if (isOp(')')) { next(); return { k: 'tuple', elts: [], line: tk.line } }
      const first = expr()
      if (isOp(')')) { next(); return first }
      const elts = [first]
      while (isOp(',')) { next(); if (isOp(')')) break; elts.push(expr()) }
      expectOp(')')
      return { k: 'tuple', elts, line: tk.line }
    }
    if (tk.t === 'op' && tk.v === '[') {
      const elts: Expr[] = []
      while (!isOp(']')) { elts.push(expr()); if (isOp(',')) next(); else break }
      expectOp(']')
      return { k: 'list', elts, line: tk.line }
    }
    throw new PySyntaxError(`unexpected ${tk.t === 'eof' ? 'end of input' : `'${tk.v}'`}`, tk.line)
  }

  const prog: Stmt[] = []
  while (peek().t !== 'eof') {
    if (peek().t === 'nl') { next(); continue }
    prog.push(statement())
  }
  return prog
}
