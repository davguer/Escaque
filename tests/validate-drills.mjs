// Validate the «Prácticas» drills with chess.js and Stockfish: legal positions, the
// user is to move, the goal is achievable (or the position holdable) and the star
// thresholds are consistent. Usage: node tests/validate-drills.mjs [--fast]
import { Chess } from '../src/core/chess.js'
import { nodeEngine } from '../scripts/node-engine.mjs'

globalThis.localStorage = { getItem: () => null, setItem: () => {} }
const { DRILLS, DRILL_GROUPS } = await import('../src/content/drills.js')
const { LESSONS } = await import('../src/content/lessons.js')
const FAST = process.argv.includes('--fast')
const eng = await nodeEngine({ hash: 64 })
let errors = 0
const fail = (d, msg) => {
  errors++
  console.log(`ERROR ${d.id}: ${msg}`)
}

function kingSq(c, color) {
  const b = c.board()
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if (b[r][f] && b[r][f].type === 'k' && b[r][f].color === color) return 'abcdefgh'[f] + (8 - r)
  return null
}

const ids = new Set()
for (const d of DRILLS) {
  if (ids.has(d.id)) fail(d, 'duplicate id')
  ids.add(d.id)
  if (!DRILL_GROUPS.find((g) => g.id === d.group)) fail(d, 'unknown group ' + d.group)
  if (d.lesson && !LESSONS.find((l) => l.id === d.lesson)) fail(d, 'unknown lesson ' + d.lesson)
  if (!['mate', 'win', 'promote', 'hold', 'capture'].includes(d.goal)) fail(d, 'bad goal')
  if (d.goal !== 'hold' && !(d.stars && d.stars[0] <= d.stars[1] && d.stars[1] <= d.maxMoves)) fail(d, 'bad star thresholds')
  let c
  try {
    c = new Chess(d.fen)
  } catch (e) {
    fail(d, 'bad fen ' + e.message)
    continue
  }
  const stm = c.turn()
  const other = stm === 'w' ? 'b' : 'w'
  const ks = kingSq(c, other)
  if (!ks || c.isAttacked(ks, stm)) fail(d, 'illegal: side not to move is in check or has no king')
  eng.send('ucinewgame')
  await eng.isReady()
  const r = await eng.search({ fen: d.fen, depth: FAST ? 16 : 20, multipv: 1 })
  const s = r.lines[0] && r.lines[0].score
  const cp = !s ? 0 : s.mate != null ? (s.mate > 0 ? 100000 : -100000) : s.cp
  const txt = !s ? '?' : s.mate != null ? '#' + s.mate : (s.cp / 100).toFixed(2)
  if (d.goal === 'hold') {
    if (Math.abs(cp) > 150) fail(d, 'not holdable: ' + txt)
  } else if (d.goal === 'mate' && s && s.mate != null) {
    if (s.mate <= 0) fail(d, 'user is getting mated: ' + txt)
    else if (s.mate > d.maxMoves) fail(d, `mate in ${s.mate} > maxMoves`)
    else if (s.mate > d.stars[0]) fail(d, `3-star threshold ${d.stars[0]} below the forced mate ${s.mate}`)
  } else if (cp < (d.known ? 150 : 400)) fail(d, 'not clearly winning: ' + txt)
  console.log(`      ${d.id.padEnd(12)} ${d.goal.padEnd(8)} ${txt.padStart(7)}  ${r.lines[0] ? r.lines[0].pv.slice(0, 6).join(' ') : ''}`)
}
console.log(`\n${DRILLS.length} drills, ${errors} errors`)
eng.quit()
process.exit(errors ? 1 : 0)
