import { Fragment, type ReactNode } from 'react'

const KW = new Set(['def', 'return', 'if', 'elif', 'else', 'while', 'for', 'in', 'and', 'or', 'not', 'pass', 'break', 'continue'])
const BUILTIN = new Set(['print', 'len', 'range', 'str', 'int', 'float', 'sum', 'max', 'min', 'abs', 'list', 'round', 'bool', 'type'])
const CONST = new Set(['True', 'False', 'None'])

function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(#.*$)|("[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(.)/g
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(line))) {
    const [tok, com, s, num, word] = m
    let cls = ''
    if (com) cls = 'tk-com'
    else if (s) cls = 'tk-str'
    else if (num) cls = 'tk-num'
    else if (word) cls = KW.has(word) ? 'tk-kw' : BUILTIN.has(word) ? 'tk-bi' : CONST.has(word) ? 'tk-num' : ''
    out.push(cls ? <span key={i++} className={cls}>{tok}</span> : <Fragment key={i++}>{tok}</Fragment>)
  }
  return out
}

export function Code({ code, active, tone, compact }: { code: string; active?: number; tone?: 'py' | 'head'; compact?: boolean }) {
  const lines = code.split('\n')
  return (
    <pre className={`code ${compact ? 'code-compact' : ''} ${tone ? `code-${tone}` : ''}`}>
      {lines.map((l, i) => (
        <div key={i} className={`code-line ${active === i + 1 ? 'is-active' : ''}`}>
          <span className="code-ln">{i + 1}</span>
          <span className="code-text">{highlight(l)}{l === '' ? ' ' : ''}</span>
        </div>
      ))}
    </pre>
  )
}
