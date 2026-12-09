// Simulate a «Práctica» (play vs engine with a goal): the user's side is played by
// Stockfish at modest depth (preferring safe promotions, like a player who knows the
// goal) and the defender exactly as in the app (depth 18, 600 ms). Prints the number
// of user moves needed. Used to calibrate the star thresholds of each drill.
// Usage: node scripts/sim-drill.mjs [drillId|all] [runs]
import { Chess } from '../src/core/chess.js'
import { nodeEngine } from './node-engine.mjs'

globalThis.localStorage = { getItem: () => null, setItem: () => {} }
const { DRILLS } = await import('../src/content/drills.js')
const [which = 'all', runsArg = '1'] = process.argv.slice(2)
const runs = +runsArg
const mv = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

const user = await nodeEngine({ hash: 32 })
const def = await nodeEngine({ hash: 32 })

function oppPawns(c, userColor) {
  let n = 0
  for (const row of c.board()) for (const p of row) if (p && p.type === 'p' && p.color !== userColor) n++
  return n
}

async function simulate(d) {
  const c = new Chess(d.fen)
  const me = c.turn()
  let moves = 0
  user.send('ucinewgame')
  def.send('ucinewgame')
  while (moves < d.maxMoves + 10) {
    // user move
    let u = null
    const legal = c.moves({ verbose: true })
    const promos = legal.filter((m) => m.promotion === 'q').map((m) => m.from + m.to + 'q')
    if (promos.length && (d.goal === 'promote' || d.goal === 'win')) {
      const r = await user.search({ fen: c.fen(), depth: 12, searchmoves: promos })
      const s = r.lines[0] && r.lines[0].score
      if (s && (s.mate > 0 || s.cp >= 300)) u = r.bestmove
    }
    if (!u) u = (await user.search({ fen: c.fen(), depth: d.goal === 'hold' ? 16 : 13 })).bestmove
    c.move(mv(u))
    moves++
    if (c.isCheckmate()) return { ok: true, moves, how: 'mate' }
    if (c.isDraw()) return { ok: d.goal === 'hold', moves, how: 'draw' }
    if (d.goal === 'capture' && !oppPawns(c, me)) return { ok: true, moves, how: 'capture' }
    if ((d.goal === 'promote' || d.goal === 'win') && c.history({ verbose: true }).slice(-1)[0].promotion) return { ok: true, moves, how: 'promote' }
    if (d.goal === 'hold' && moves >= d.maxMoves) return { ok: true, moves, how: 'held' }
    const r = await def.search({ fen: c.fen(), depth: 18, movetime: 600 })
    c.move(mv(r.bestmove))
    if (c.isCheckmate()) return { ok: false, moves, how: 'mated' }
    if (c.isDraw()) return { ok: d.goal === 'hold', moves, how: 'draw' }
  }
  return { ok: false, moves, how: 'too long' }
}

for (const d of DRILLS) {
  if (which !== 'all' && d.id !== which) continue
  const res = []
  for (let k = 0; k < runs; k++) res.push(await simulate(d))
  console.log(d.id.padEnd(16), d.goal.padEnd(8), `max ${d.maxMoves} stars ${(d.stars || []).join('/')}`, '→', res.map((r) => `${r.ok ? 'ok' : 'FAIL'} ${r.moves} (${r.how})`).join(', '))
}
user.quit()
def.quit()
process.exit(0)
