// Quick position probe for writing lessons:
//   node scripts/probe.mjs "<fen>" [depth] [multipv]
//   node scripts/probe.mjs --file positions.txt   (one "fen | note" per line)
// Prints legality, side to move, and the engine's top lines in SAN.
import { readFileSync } from 'node:fs'
import { Chess } from '../src/core/chess.js'
import { nodeEngine } from './node-engine.mjs'

const args = process.argv.slice(2)
let items = []
let depth = 18
let mpv = 3
if (args[0] === '--file') {
  items = readFileSync(args[1], 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [fen, ...rest] = l.split('|')
      return { fen: fen.trim(), note: rest.join('|').trim() }
    })
  if (args[2]) depth = +args[2]
  if (args[3]) mpv = +args[3]
} else {
  items = [{ fen: args[0], note: '' }]
  if (args[1]) depth = +args[1]
  if (args[2]) mpv = +args[2]
}

function san(fen, pv, n = 8) {
  const c = new Chess(fen)
  const out = []
  for (const u of pv.slice(0, n)) {
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      if (!m) break
      out.push(m.san)
    } catch (e) {
      break
    }
  }
  return out.join(' ')
}
const fmt = (s) => (s.mate != null ? `#${s.mate}` : (s.cp / 100).toFixed(2))

const eng = await nodeEngine({ hash: 64 })
for (const it of items) {
  let c
  try {
    c = new Chess(it.fen)
  } catch (e) {
    console.log(`\n✗ INVALID FEN ${it.fen} (${e.message}) ${it.note}`)
    continue
  }
  const status = c.isCheckmate() ? 'CHECKMATE' : c.isStalemate() ? 'STALEMATE' : c.inCheck() ? 'check' : ''
  console.log(`\n■ ${it.note} [${c.turn() === 'w' ? 'blancas' : 'negras'} mueven] ${status}\n  ${it.fen}`)
  if (c.isGameOver()) continue
  eng.send('ucinewgame')
  await eng.isReady()
  const r = await eng.search({ fen: it.fen, depth, multipv: mpv })
  for (const l of r.lines) console.log(`  ${l.multipv}. ${fmt(l.score).padStart(7)}  ${san(it.fen, l.pv)}`)
}
eng.quit()
