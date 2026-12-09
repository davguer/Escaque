import { fileURLToPath } from 'node:url'
import { nodeEngine } from '../scripts/node-engine.mjs'
import { analyzeGame } from '../src/logic/analyze.js'
import { Chess } from '../src/core/chess.js'
import { readFileSync } from 'node:fs'
const ob = JSON.parse(readFileSync(fileURLToPath(new URL('../data/openings.json', import.meta.url)),'utf8'))
const book = new Set(ob.book)
const pgn = process.argv[2] || '1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#'
const c = new Chess(); c.loadPgn(pgn)
const moves = c.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||''))
const eng = await nodeEngine()
const t0 = Date.now()
const a = await analyzeGame(eng, {moves}, {depth: +(process.argv[3]||14), book})
console.log('time', Date.now()-t0, 'ms')
for (const p of a.plies) console.log(String(Math.floor(p.ply/2)+1).padStart(2), p.color, p.san.padEnd(7), p.cls.padEnd(11), 'loss', p.loss.toFixed(3), 'wB', p.wBefore.toFixed(1), 'wA', p.wAfter.toFixed(1), p.best!==p.uci? 'best '+p.best : '', p.sacrifice? 'SAC '+JSON.stringify(p.sacrifice):'')
console.log('accuracy', a.accuracy, 'phases', JSON.stringify(a.phases))
console.log('counts', JSON.stringify(a.counts))
eng.quit()
