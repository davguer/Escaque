// Validate every lesson block with chess.js and Stockfish:
//  - FEN syntax and legality (the side that is not to move may not be in check)
//  - puzzles: legal solution; every player move must be the engine's choice and,
//    unless it is the final mate, clearly better than the alternatives; the
//    opponent's replies should be the engine's best defence
//  - practice positions: winnable for 'mate' / 'promote' / 'win', holdable for 'hold'
//  - demos: legal move sequences
//  - lichess sets: enough puzzles of that theme and rating range
// Usage: node tests/validate-lessons.mjs [lessonIdPrefix] [--fast]
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { Chess } from '../src/core/chess.js'
import { nodeEngine } from '../scripts/node-engine.mjs'

globalThis.localStorage = { getItem: () => null, setItem: () => {} }
const { LESSONS: CURRICULUM, COURSE_LESSONS, STEPS } = await import('../src/content/lessons.js')
// the six steps and the opening courses (lessons with `course` instead of `step`)
const LESSONS = [...CURRICULUM, ...COURSE_LESSONS]
const raw = JSON.parse(readFileSync(fileURLToPath(new URL('../data/puzzles.json', import.meta.url)), 'utf8'))
const puzzles = raw.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') }))

const args = process.argv.slice(2)
const only = args.find((a) => !a.startsWith('--'))
const FAST = args.includes('--fast')
const DEPTH = FAST ? 14 : 18

const eng = await nodeEngine({ hash: 64 })
let errors = 0
let warns = 0
const fail = (l, i, msg) => {
  errors++
  console.log(`ERROR ${l.id}#${i}: ${msg}`)
}
const warn = (l, i, msg) => {
  warns++
  console.log(`warn  ${l.id}#${i}: ${msg}`)
}

const mv = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const num = (s) => (!s ? 0 : s.mate != null ? (s.mate > 0 ? 100000 - s.mate * 100 : -100000 - s.mate * 100) : s.cp)
const fmt = (s) => (!s ? '?' : s.mate != null ? '#' + s.mate : (s.cp / 100).toFixed(2))

function kingSq(c, color) {
  const b = c.board()
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = b[r][f]
    if (p && p.type === 'k' && p.color === color) return 'abcdefgh'[f] + (8 - r)
  }
  return null
}

/** Returns an error string or null. needKings=false allows piece-only diagrams. */
function checkFen(fen, needKings = true) {
  if (!/^([1-8pnbrqkPNBRQK]{1,8}\/){7}[1-8pnbrqkPNBRQK]{1,8} [wb] /.test(fen)) return 'bad fen syntax'
  const hasKings = /k/.test(fen.split(' ')[0]) && /K/.test(fen.split(' ')[0])
  if (!hasKings) return needKings ? 'missing king' : null
  let c
  try {
    c = new Chess(fen)
  } catch (e) {
    return 'chess.js rejects fen: ' + e.message
  }
  const stm = c.turn()
  const other = stm === 'w' ? 'b' : 'w'
  const ks = kingSq(c, other)
  if (ks && c.isAttacked(ks, stm)) return `illegal: ${other === 'w' ? 'white' : 'black'} (not to move) is in check`
  return null
}

async function search(fen, multipv = 2, depth = DEPTH) {
  eng.send('ucinewgame')
  await eng.isReady()
  return eng.search({ fen, depth, multipv })
}

const big = (s) => s && (s.mate != null ? s.mate > 0 : s.cp >= 250)

async function checkPuzzle(l, i, b) {
  const c = new Chess(b.fen)
  for (let k = 0; k < b.solution.length; k++) {
    const u = b.solution[k]
    const fenBefore = c.fen()
    let m = null
    try {
      m = c.move(mv(u))
    } catch (e) {
      m = null
    }
    if (!m) return fail(l, i, `illegal solution move ${u} at step ${k}`)
    if (b.skipEngine) continue
    const isPlayer = k % 2 === 0
    const isLast = k === b.solution.length - 1
    if (isPlayer) {
      if (c.isCheckmate()) continue // any mate is accepted by the runner on the last move; a mate ends the line
      const r = await search(fenBefore, 2)
      const best = r.lines[0]
      if (!best) {
        warn(l, i, 'engine returned no lines at step ' + k)
        continue
      }
      if (best.pv[0] !== u) {
        // is the solution move at least as good (same score)?
        const r2 = await eng.search({ fen: fenBefore, depth: DEPTH, multipv: 1, searchmoves: [u] })
        const sol = r2.lines[0] && r2.lines[0].score
        if (b.anyMate && sol && sol.mate != null && sol.mate > 0) continue
        if (sol && num(best.score) - num(sol) <= 40) warn(l, i, `step ${k}: ${u} (${fmt(sol)}) ≈ engine ${best.pv[0]} (${fmt(best.score)})`)
        else if (sol && big(sol) && big(best.score)) warn(l, i, `step ${k}: ${u} wins too (${fmt(sol)}) but engine prefers ${best.pv[0]} (${fmt(best.score)})`)
        else fail(l, i, `step ${k}: ${u} (${fmt(sol)}) is not best: engine ${best.pv[0]} (${fmt(best.score)})`)
      } else if (!b.anyMate && r.lines[1] && !isLast) {
        const s1 = best.score
        const s2 = r.lines[1].score
        const ambiguous = s1.mate != null ? s2.mate != null && s2.mate > 0 && s2.mate <= s1.mate + 1 : big(s2) && num(s1) - num(s2) < 150
        if (ambiguous) warn(l, i, `step ${k}: alternative ${r.lines[1].pv[0]} (${fmt(s2)}) close to ${u} (${fmt(s1)})`)
      } else if (!b.anyMate && r.lines[1] && isLast && best.score.mate == null) {
        const s1 = best.score
        const s2 = r.lines[1].score
        if (big(s2) && num(s1) - num(s2) < 150) warn(l, i, `last step: alternative ${r.lines[1].pv[0]} (${fmt(s2)}) close to ${u} (${fmt(s1)})`)
      }
    } else {
      const r = await search(fenBefore, 1, Math.min(DEPTH, 16))
      const best = r.lines[0]
      if (best && best.pv[0] !== u) {
        const r2 = await eng.search({ fen: fenBefore, depth: Math.min(DEPTH, 16), multipv: 1, searchmoves: [u] })
        const sol = r2.lines[0] && r2.lines[0].score
        if (!sol || num(best.score) - num(sol) > 60) warn(l, i, `step ${k}: reply ${u} (${fmt(sol)}) is not the best defence ${best.pv[0]} (${fmt(best.score)})`)
      }
    }
  }
}

const TYPES = new Set(['text', 'board', 'demo', 'stars', 'puzzle', 'lichess', 'quiz', 'click', 'play', 'candidates'])
let blocks = 0
const seenIds = new Set()
for (const l of LESSONS) {
  if (seenIds.has(l.id)) fail(l, '-', 'duplicate id')
  seenIds.add(l.id)
}
for (const l of LESSONS) {
  if (only && !l.id.startsWith(only)) continue
  if (l.course ? l.step != null : !STEPS.find((s) => s.n === l.step)) fail(l, '-', 'unknown step')
  for (let i = 0; i < l.blocks.length; i++) {
    const b = l.blocks[i]
    blocks++
    if (!TYPES.has(b.t)) {
      fail(l, i, 'unknown block type ' + b.t)
      continue
    }
    if (['board', 'quiz', 'click'].includes(b.t) && b.fen) {
      const e = checkFen(b.fen, false)
      if (e) fail(l, i, e + ' ' + b.fen)
    }
    if (b.t === 'quiz') {
      if (b.answer == null || !b.options || b.answer >= b.options.length) fail(l, i, 'quiz answer')
      if (b.reveal && b.reveal.fen) {
        const e = checkFen(b.reveal.fen, false)
        if (e) fail(l, i, 'reveal: ' + e)
      }
    }
    if (b.t === 'click') {
      if (!b.answer || !b.answer.length || b.answer.some((s) => !/^[a-h][1-8]$/.test(s))) fail(l, i, 'click answer')
    }
    if (b.t === 'puzzle') {
      const e = checkFen(b.fen)
      if (e) {
        fail(l, i, 'puzzle: ' + e + ' ' + b.fen)
        continue
      }
      await checkPuzzle(l, i, b)
    }
    if (b.t === 'play') {
      const e = checkFen(b.fen)
      if (e) {
        fail(l, i, 'play: ' + e)
        continue
      }
      const r = await search(b.fen, 1, FAST ? 18 : 22)
      const s = r.lines[0].score
      if (b.goal === 'mate') {
        if (s.mate == null && s.cp >= 400) console.log(`ok    ${l.id}#${i}: winning ${s.cp} (mate not proven)`)
        else if (s.mate == null || s.mate <= 0) fail(l, i, 'no forced mate found ' + JSON.stringify(s))
        else if (s.mate > b.maxMoves) fail(l, i, `mate in ${s.mate} > maxMoves ${b.maxMoves}`)
      } else if (b.goal === 'hold') {
        const cp = num(s)
        if (Math.abs(cp) > 150) fail(l, i, 'hold position is not balanced: ' + fmt(s))
      } else {
        const cp = num(s)
        if (cp < 400) fail(l, i, 'not clearly winning: ' + fmt(s))
      }
    }
    if (b.t === 'lichess') {
      const pool = puzzles.filter((p) => p.themes.includes(b.theme) && p.rating >= b.min && p.rating <= b.max)
      if (pool.length < b.count) fail(l, i, `only ${pool.length} puzzles for ${b.theme} ${b.min}-${b.max}`)
      else if (pool.length < b.count * 2) warn(l, i, `small pool ${pool.length} for ${b.theme} ${b.min}-${b.max}`)
    }
    if (b.t === 'candidates') {
      if (b.from) {
        const pool = puzzles.filter((p) => p.themes.includes(b.from.theme) && p.rating >= b.from.min && p.rating <= b.from.max)
        if (!pool.length) fail(l, i, 'no candidates pool')
      } else {
        const e = checkFen(b.fen)
        if (e) fail(l, i, 'candidates: ' + e)
      }
    }
    if (b.t === 'stars') {
      if (!/^[a-h][1-8]$/.test(b.start)) fail(l, i, 'bad start')
    }
    if (b.t === 'demo') {
      const e = checkFen(b.fen)
      if (e) {
        fail(l, i, 'demo: ' + e)
        continue
      }
      const c = new Chess(b.fen)
      for (const u of b.moves) {
        let m = null
        try {
          m = c.move(mv(u))
        } catch (err) {
          m = null
        }
        if (!m) {
          fail(l, i, 'illegal demo move ' + u)
          break
        }
      }
      if (b.notes && b.notes.length !== b.moves.length) fail(l, i, `notes ${b.notes.length} vs moves ${b.moves.length}`)
    }
  }
}
console.log(`\n${LESSONS.length} lessons, ${blocks} blocks checked, ${errors} errors, ${warns} warnings`)
eng.quit()
process.exit(errors ? 1 : 0)
