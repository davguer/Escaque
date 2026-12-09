// Validate the exercises of Heisman's Everyone's 2nd Chess Book (2.1 y 2.2):
// the book's solution lines are legal routes of the minimum length, the «routes»
// exercises have the routes the book says, the mate-square positions have the
// mates the book shows, and the engine positions are legal and won (Stockfish).
// Usage: node tests/validate-heisman.mjs [--fast]   (--fast: no engine)
import { Chess } from '../src/core/chess.js'
import { BOOK_EX, tourOrder } from '../src/content/heisman.js'
import { fenMap, shortestRoutes, pieceDests, moved, pawnAttacks, randomHunt, randomField } from '../src/logic/vision.js'

const FAST = process.argv.includes('--fast')
let errors = 0
const fail = (e, msg) => {
  errors++
  console.log(`ERROR ${e.id}: ${msg}`)
}
const ok = (e, msg) => console.log(`ok    ${e.id}: ${msg}`)

// the expected data from the book (what its captions say)
const EXPECT = {
  'h-obst-1': { dist: 2, firsts: ['b3', 'f6'] },
  'h-obst-2': { dist: 2, firsts: ['b3'] },
  'h-obst-3': { dist: 3 },
  'h-obst-4': { dist: 3, firsts: ['f1'] },
  'h-corner': { dist: 6 },
  'h-mate-q': { mates: ['g1', 'g2', 'h3', 'h4', 'h5'] }, // the white pawns in the book's diagram
}

/** Plays a book route like «Nb6-a4-b2-d1-f2xh1» with the obstacle rules. */
function checkLine(e) {
  let map = fenMap(e.fen)
  let at = e.from
  const sqs = e.book.replace(/^[NBRQK]/, '').split(/[-x]/)
  for (const s of sqs) {
    if (!pieceDests(map, at).includes(s)) return `jugada ilegal ${at}-${s}`
    if (s !== e.target && map[s]) return `${s} está ocupada`
    map = moved(map, at, s)
    at = s
  }
  if (at !== e.target) return `la línea acaba en ${at}, no en ${e.target}`
  return sqs.length
}

for (const e of BOOK_EX) {
  if (e.kind === 'hunt') {
    const map = fenMap(e.fen)
    if (!map[e.from] || map[e.from][0] !== 'w') fail(e, `no hay pieza blanca en ${e.from}`)
    if (!map[e.target] || map[e.target][0] !== 'b') fail(e, `no hay pieza negra en ${e.target}`)
    const r = shortestRoutes(map, e.from, e.target, { maxPaths: 5000 })
    if (!isFinite(r.dist)) {
      fail(e, 'objetivo inalcanzable')
      continue
    }
    const firsts = [...new Set(r.paths.map((p) => p[0]))].sort()
    const x = EXPECT[e.id]
    if (x && x.dist !== r.dist) fail(e, `mínimo ${r.dist}, el libro dice ${x.dist}`)
    if (x && x.firsts && JSON.stringify(x.firsts) !== JSON.stringify(firsts)) fail(e, `primeras jugadas ${firsts}, el libro dice ${x.firsts}`)
    let msg = `mínimo ${r.dist} jugadas, ${r.paths.length} rutas mínimas (primeras: ${firsts.join(' ')})`
    if (/^[NBRQK]?[a-h]\d/.test(e.book || '')) {
      const n = checkLine(e)
      if (typeof n === 'string') fail(e, `línea del libro: ${n}`)
      else if (n < r.dist) fail(e, `la línea del libro tiene ${n} jugadas y el mínimo es ${r.dist}`)
      else msg += n === r.dist ? ' · línea del libro OK (mínima)' : ` · línea del libro legal, ${n} jugadas (no es la más corta)`
    }
    if (e.easier) {
      for (const s of e.easier) {
        const m2 = { ...map }
        delete m2[s]
        msg += ` · sin ${s}: ${shortestRoutes(m2, e.from, e.target, { maxPaths: 1 }).dist}`
      }
    }
    ok(e, msg)
  } else if (e.kind === 'tour') {
    const map = fenMap(e.fen)
    const forb = pawnAttacks(map, 'w')
    for (const s in map) if (map[s] === 'wP') forb.add(s)
    const order = tourOrder(forb).filter((s) => s !== e.from)
    // every next square reachable avoiding the forbidden squares
    let at = e.from
    let total = 0
    for (const s of order) {
      const m = { [at]: 'bN' }
      const r = shortestRoutes(m, at, s, { forbidden: forb, maxPaths: 1 })
      if (!isFinite(r.dist)) fail(e, `${s} inalcanzable desde ${at}`)
      total += r.dist
      at = s
    }
    if (!order.slice(0, 2).every((s, i) => s === ['g8', 'f8'][i])) fail(e, 'el orden no empieza por g8, f8')
    const r7 = order.filter((s) => s[1] === '7')
    if (r7.join() !== 'a7,c7,f7,h7') fail(e, `fila 7 ${r7} (el libro: a7, c7, f7, h7)`)
    if (order[order.length - 1] !== 'h1') fail(e, 'no acaba en h1')
    ok(e, `${order.length} casillas, mínimo total ${total} saltos; prohibidas: ${[...forb].sort().join(' ')}`)
  } else if (e.kind === 'mateSq') {
    const c = new Chess(e.fen)
    const opp = new Chess(e.fen.replace(' w ', ' b '))
    if (opp.inCheck()) fail(e, 'posición ilegal: el rey negro está en jaque y mueven blancas')
    const mates = c
      .moves({ verbose: true })
      .filter((m) => m.from === e.from)
      .filter((m) => {
        c.move(m)
        const r = c.isCheckmate()
        c.undo()
        return r
      })
      .map((m) => m.to)
      .sort()
    const x = EXPECT[e.id]
    if (!mates.length) fail(e, 'ninguna jugada da mate')
    if (x && JSON.stringify(x.mates) !== JSON.stringify(mates)) fail(e, `mates ${mates}, el libro ${x.mates}`)
    const stale = c
      .moves({ verbose: true })
      .filter((m) => m.from === e.from)
      .filter((m) => {
        c.move(m)
        const r = c.isStalemate()
        c.undo()
        return r
      })
      .map((m) => m.to)
    ok(e, `mates: ${mates.join(' ')}${stale.length ? ` · ahogan: ${stale.join(' ')}` : ''}`)
  } else if (e.kind === 'ladder') {
    const c = new Chess(e.fen)
    try {
      for (const s of e.line) c.move(s)
      if (!c.isCheckmate()) fail(e, 'la línea no acaba en mate')
      else ok(e, `línea legal y acaba en mate (${e.line.length} medias jugadas)`)
    } catch (err) {
      fail(e, `línea ilegal: ${err.message}`)
    }
  } else if (e.kind === 'engine') {
    try {
      const c = new Chess(e.fen)
      if (c.turn() !== 'w') fail(e, 'no juegan blancas')
      ok(e, 'posición legal')
    } catch (err) {
      fail(e, `FEN ilegal: ${err.message}`)
    }
  }
}

// random generators
for (const t of ['R', 'B', 'K', 'Q', 'N']) {
  for (let i = 0; i < 50; i++) {
    const h = randomHunt(t, { obstacles: 6 })
    if (!h || !isFinite(h.dist)) fail({ id: 'random-' + t }, 'el generador de caza falla')
    const f = randomField(t)
    if (!f) fail({ id: 'field-' + t }, 'el generador de campos falla')
  }
}
console.log('ok    generadores aleatorios (250 posiciones)')

if (!FAST) {
  const { nodeEngine } = await import('../scripts/node-engine.mjs')
  const eng = await nodeEngine({ hash: 64 })
  for (const e of BOOK_EX.filter((x) => x.kind === 'engine')) {
    const res = await eng.search({ fen: e.fen, depth: 24 })
    const sc = res.lines && res.lines[0] && res.lines[0].score
    const mate = sc && sc.mate
    if (!mate || mate <= 0) fail(e, `Stockfish no ve mate: ${JSON.stringify(sc)}`)
    else if (mate > e.stars[0]) fail(e, `mate en ${mate} pero tres estrellas exigen ${e.stars[0]}`)
    else ok(e, `Stockfish: mate en ${mate} (estrellas ${e.stars.join('/')}, máximo ${e.maxMoves})`)
  }
  eng.quit && eng.quit()
}
console.log(errors ? `\n${errors} errores` : '\nTodo correcto')
process.exit(errors ? 1 : 0)
