// Engine check of the repertoire: every move of «our» side must be close to Stockfish's
// choice (loss ≤ 60 cp at the given depth) and the final position must be acceptable.
// Traps: prints the final evaluation. Usage: node tests/check-repertoire-engine.mjs [id] [depth]
import { Chess } from '../src/core/chess.js'
import { nodeEngine } from '../scripts/node-engine.mjs'
import { REPERTOIRE, TRAPS } from '../src/content/repertoire.js'

const args = process.argv.slice(2)
const only = args.find((a) => !/^\d+$/.test(a) && a !== 'all')
const DEPTH = +(args.find((a) => /^\d+$/.test(a)) || 16)
const eng = await nodeEngine({ hash: 64 })
const num = (s) => (!s ? 0 : s.mate != null ? (s.mate > 0 ? 10000 - s.mate : -10000 - s.mate) : s.cp)
const fmt = (s) => (!s ? '?' : s.mate != null ? '#' + s.mate : (s.cp / 100).toFixed(2))
let flagged = 0

for (const l of [...REPERTOIRE, ...TRAPS]) {
  if (only && l.id !== only) continue
  const c = new Chess()
  const ours = l.side || null
  const issues = []
  for (const [i, san] of l.moves.entries()) {
    const fen = c.fen()
    const m = c.move(san)
    if (ours && m.color === ours) {
      const u = m.from + m.to + (m.promotion || '')
      const best = await eng.search({ fen, depth: DEPTH, multipv: 1 })
      const mine = best.bestmove === u ? best : await eng.search({ fen, depth: DEPTH, multipv: 1, searchmoves: [u] })
      const loss = num(best.lines[0].score) - num(mine.lines[0].score)
      if (loss > 60) issues.push(`${i}:${san} pierde ${loss} cp (mejor ${best.bestmove}, ${fmt(best.lines[0].score)})`)
    }
  }
  const fin = await eng.search({ fen: c.fen(), depth: DEPTH, multipv: 1 })
  const s = fin.lines[0] && fin.lines[0].score
  // final score from White's point of view
  const white = !s ? null : c.turn() === 'w' ? s : { cp: s.cp != null ? -s.cp : undefined, mate: s.mate != null ? -s.mate : undefined }
  const fromOurs = ours === 'b' && white ? { cp: white.cp != null ? -white.cp : undefined, mate: white.mate != null ? -white.mate : undefined } : white
  // lines may accept a worse final engine score (minEval, in cp from our side): the
  // King's Indian main lines, for instance, are around −0.6/−0.9 at these depths
  const floor = l.minEval != null ? l.minEval : -60
  if (ours && fromOurs && num(fromOurs) < floor) issues.push(`posición final mala para nuestro bando: ${fmt(fromOurs)}`)
  if (issues.length) flagged++
  console.log(`${issues.length ? 'FLAG' : 'ok  '} ${l.id.padEnd(20)} final (blancas) ${c.isCheckmate() ? 'mate' : fmt(white)}${issues.length ? '\n     ' + issues.join('\n     ') : ''}`)
}
console.log(`\n${flagged} lines flagged`)
eng.quit()
process.exit(0)
