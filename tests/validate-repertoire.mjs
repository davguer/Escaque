import { fileURLToPath } from 'node:url'
import { Chess } from '../src/core/chess.js'
import { REPERTOIRE, TRAPS } from '../src/content/repertoire.js'
import { readFileSync } from 'node:fs'
import { setOpeningsData, openingOf } from '../src/core/openings.js'
setOpeningsData(JSON.parse(readFileSync(fileURLToPath(new URL('../data/openings.json', import.meta.url)), 'utf8')))
let errors = 0
for (const l of [...REPERTOIRE, ...TRAPS]) {
  const c = new Chess()
  const ucis = []
  for (const [i, san] of l.moves.entries()) {
    let m = null
    try { m = c.move(san) } catch (e) {}
    if (!m) { console.log('ERROR', l.id, 'illegal', i, san, c.fen()); errors++; break }
    ucis.push(m.from + m.to + (m.promotion || ''))
  }
  for (const k of Object.keys(l.notes || {})) if (+k >= l.moves.length) { console.log('ERROR', l.id, 'note index', k); errors++ }
  const op = openingOf(ucis)
  console.log(l.id.padEnd(20), (op ? op.es : '-').slice(0, 70), c.isCheckmate() ? '[mate]' : '')
}
console.log('errors', errors)
