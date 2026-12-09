// Bot-vs-bot matches to check that every level beats the one below.
// usage: node scripts/calibrate-bots.mjs "250,400" 10   (pairs separated by ;)
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { nodeEngine } from './node-engine.mjs'
import { Chess } from '../src/core/chess.js'
import { chooseBotMove, customBot, mulberry32 } from '../src/logic/bots.js'
import { setOpeningsData, bookNext } from '../src/core/openings.js'

setOpeningsData(JSON.parse(readFileSync(fileURLToPath(new URL('../data/openings.json', import.meta.url)), 'utf8')))

const pairs = (process.argv[2] || '250,400').split(';').map((p) => p.split(',').map(Number))
const games = parseInt(process.argv[3] || '10', 10)

async function playGame(eA, eB, botA, botB, aIsWhite, seed) {
  const rng = mulberry32(seed)
  const c = new Chess()
  const hist = []
  eA.newGame()
  eB.newGame()
  while (!c.isGameOver() && hist.length < 180) {
    const whiteToMove = c.turn() === 'w'
    const useA = whiteToMove === aIsWhite
    const r = await chooseBotMove({ engine: useA ? eA : eB, fen: c.fen(), history: hist, bot: useA ? botA : botB, bookNext, rng })
    if (!r || !r.uci) break
    const m = c.move({ from: r.uci.slice(0, 2), to: r.uci.slice(2, 4), promotion: r.uci[4] })
    if (!m) break
    hist.push(r.uci)
  }
  let res
  if (c.isCheckmate()) res = c.turn() === 'w' ? -1 : 1
  else if (c.isGameOver()) res = 0
  else {
    const s = await eA.search({ fen: c.fen(), depth: 12 })
    const sc = s.lines[0] ? s.lines[0].score : { cp: 0 }
    let cp = sc.mate != null ? (sc.mate > 0 ? 1000 : -1000) : sc.cp
    if (c.turn() === 'b') cp = -cp
    res = cp > 300 ? 1 : cp < -300 ? -1 : 0
  }
  // result from A's perspective
  return aIsWhite ? res : -res
}

const eA = await nodeEngine({ hash: 16 })
const eB = await nodeEngine({ hash: 16 })
for (const [ea, eb] of pairs) {
  const A = customBot(ea)
  const B = customBot(eb)
  let score = 0
  let w = 0
  let d = 0
  let l = 0
  const t0 = Date.now()
  for (let g = 0; g < games; g++) {
    const r = await playGame(eA, eB, A, B, g % 2 === 0, 1000 + g * 7919 + ea)
    if (r > 0) w++
    else if (r < 0) l++
    else d++
    score += r > 0 ? 1 : r === 0 ? 0.5 : 0
  }
  const pct = score / games
  const diff = pct <= 0 ? -800 : pct >= 1 ? 800 : Math.round(-400 * Math.log10(1 / pct - 1))
  console.log(`${ea} vs ${eb}: +${w} =${d} -${l}  score ${(pct * 100).toFixed(0)}%  perf diff ${diff} (expected ${ea - eb})  ${((Date.now() - t0) / 1000).toFixed(0)}s`)
}
eA.quit()
eB.quit()
