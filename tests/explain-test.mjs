import { fileURLToPath } from 'node:url'
import { nodeEngine } from '../scripts/node-engine.mjs'
import { analyzeGame } from '../src/logic/analyze.js'
import { explainPly, summarizeGame } from '../src/logic/explain.js'
import { Chess } from '../src/core/chess.js'
import { readFileSync } from 'node:fs'
const ob = JSON.parse(readFileSync(fileURLToPath(new URL('../data/openings.json', import.meta.url)),'utf8'))
const book = new Set(ob.book)
const pgn = process.argv[2]
const c = new Chess(); c.loadPgn(pgn)
const moves = c.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||''))
const eng = await nodeEngine()
const a = await analyzeGame(eng, {moves}, {depth: 12, book})
for (const p of a.plies) {
  const e = explainPly(p, {})
  console.log(`${Math.floor(p.ply/2)+1}${p.color==='w'?'.':'...'} ${p.san} [${p.cls}] ${e.title} :: ${e.text} ${e.tip? '(TIP: '+e.tip+')':''} tags=${e.tags.join(',')}`)
}
console.log('SUMMARY W:', summarizeGame(a, 'w'))
console.log('SUMMARY B:', summarizeGame(a, 'b'))
eng.quit()
