import { run } from '../engine/interp'
import type { MisId } from '../engine/misconceptions'

// Sample students for demos. Their answers are produced by running the
// program on their wrong machine, exactly as the diagnoser assumes.
export interface Persona { id: string; name: string; blurb: string; mind: MisId[] }

export const PERSONAS: Persona[] = [
  { id: 'maya', name: 'Maya', blurb: 'thinks b = a copies a list, and that range includes its end', mind: ['ALIAS_COPIES', 'RANGE_INCLUSIVE'] },
  { id: 'jordan', name: 'Jordan', blurb: 'thinks return shows the value on screen', mind: ['RETURN_PRINTS'] },
  { id: 'priya', name: 'Priya', blurb: 'treats variables like spreadsheet cells, and expects while to stop mid-loop', mind: ['LINKED_VARS', 'WHILE_WATCHES'] },
  { id: 'leo', name: 'Leo', blurb: 'holds no misconceptions from the catalogue', mind: [] },
]

export function personaAnswer(code: string, mind: MisId[]): string {
  const r = run(code, { mind })
  const lines = [...r.out]
  if (r.error) lines.push('Error')
  if (r.timedOut) lines.push('(runs forever)')
  return lines.join('\n')
}
