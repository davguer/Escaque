// Full-game analysis: evaluates every position with the engine, then
// classifies each move and computes accuracy, phases and key moments.
import { Chess, safeChess, playUci, posKey, phaseOf, nullMoveFen, opposite, VALUES, START_FEN } from '../core/chess.js'
import { negate, toWhite } from '../core/uci.js'
import { classifyMove, winPct, scoreCp, gameAccuracy, moveAccuracy, simpleAccuracy, CLASS_ORDER } from './classify.js'
import { hangingPieces } from './tactics.js'

export const DEPTHS = { rapido: 12, normal: 15, profundo: 18 }

/** Terminal evaluation for a position (side to move POV) or null. */
export function terminalScore(chess) {
  if (chess.isCheckmate()) return { mate: -0.5 } // side to move is checkmated
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition() || chess.isDrawByFiftyMoves()) return { cp: 0 }
  return null
}

/** Evaluate one position. Returns {lines:[{uci, score, pv}], terminal} (scores side-to-move POV). */
export async function evalPosition(engine, { startFen = START_FEN, moves = [], fen, depth = 14, multipv = 2, movetime, onInfo }) {
  const c = safeChess(fen || startFen)
  if (!fen) for (const u of moves) playUci(c, u)
  const term = terminalScore(c)
  if (term) return { lines: [], terminal: term, fen: c.fen() }
  const res = await engine.search({
    fen: fen || startFen,
    moves: fen ? [] : moves,
    depth,
    movetime,
    multipv,
    onInfo,
  })
  const lines = (res.lines || [])
    .filter((l) => l.pv && l.pv.length)
    .map((l) => ({ uci: l.pv[0], score: l.score, pv: l.pv.slice(0, 14), depth: l.depth }))
  if (!lines.length && res.bestmove) lines.push({ uci: res.bestmove, score: { cp: 0 }, pv: [res.bestmove], depth: 0 })
  return { lines, terminal: null, fen: c.fen() }
}

/** Pieces of `color` newly left en prise by a move (not hanging before it). */
export function newlyHanging(fenBefore, fenAfter, color) {
  const after = safeChess(fenAfter)
  if (!after) return []
  const hangAfter = hangingPieces(after, color)
  if (!hangAfter.length) return []
  const nm = nullMoveFen(fenBefore)
  const before = nm ? safeChess(nm) : null
  const beforeSet = new Set((before ? hangingPieces(before, color) : []).map((h) => h.sq))
  return hangAfter.filter((h) => !beforeSet.has(h.sq))
}

/**
 * Analyze a game.
 * game: {startFen, moves:[uci]} ; opts: {depth, book:Set, onProgress}
 * Returns analysis object stored with the game.
 */
export async function analyzeGame(engine, game, opts = {}) {
  const depth = opts.depth || DEPTHS.normal
  const startFen = game.startFen || START_FEN
  const moves = game.moves
  const book = opts.book
  const chess = new Chess(startFen)
  const positions = [{ fen: chess.fen(), key: posKey(chess), turn: chess.turn(), legal: chess.moves().length }]
  const played = []
  for (const u of moves) {
    const m = playUci(chess, u)
    if (!m) break
    played.push(m)
    positions.push({ fen: chess.fen(), key: posKey(chess), turn: chess.turn(), legal: chess.isGameOver() ? 0 : chess.moves().length, mate: chess.isCheckmate() })
  }
  const N = played.length
  const evals = new Array(N + 1)
  engine.newGame && engine.newGame()
  const deep = depth + (opts.verifyExtra ?? 4)
  // rough work estimate for the progress bar: first pass + ~20% verification
  let total = N + 1 + Math.ceil((N + 1) * 0.2)
  let doneCount = 0
  const tick = () => opts.onProgress && opts.onProgress(Math.min(doneCount, total), total)
  for (let k = 0; k <= N; k++) {
    if (opts.signal && opts.signal.aborted) throw new Error('cancelled')
    evals[k] = await evalPosition(engine, { startFen, moves: moves.slice(0, k), depth, multipv: 2 })
    evals[k].d = depth
    doneCount++
    tick()
    opts.onPartial && opts.onPartial(k, evals)
  }
  let a = buildAnalysis({ startFen, positions, played, evals, book, depth })
  // Verification: re-search suspicious moves deeper so that shallow-search
  // artefacts (a missed sacrifice or mate) do not become false blunders.
  const checked = new Set()
  for (let round = 0; round < 2; round++) {
    const sus = a.plies.filter((p) => !checked.has(p.ply) && (p.loss >= 0.07 || p.inconsistent || ['brilliant', 'great', 'miss'].includes(p.cls)))
    if (!sus.length) break
    const todo = new Set()
    for (const p of sus) {
      checked.add(p.ply)
      todo.add(p.ply)
      todo.add(p.ply + 1)
    }
    const list = [...todo].filter((k) => k <= N && evals[k].d < deep).sort((x, y) => x - y)
    total = Math.max(total, doneCount + list.length)
    for (const k of list) {
      if (opts.signal && opts.signal.aborted) throw new Error('cancelled')
      evals[k] = await evalPosition(engine, { startFen, moves: moves.slice(0, k), depth: deep, multipv: 2 })
      evals[k].d = deep
      doneCount++
      tick()
    }
    a = buildAnalysis({ startFen, positions, played, evals, book, depth })
  }
  opts.onProgress && opts.onProgress(total, total)
  return a
}

/** Score of a position for its side to move. */
function posScore(ev) {
  if (ev.terminal) return ev.terminal
  return ev.lines[0] ? ev.lines[0].score : { cp: 0 }
}

export function buildAnalysis({ startFen, positions, played, evals, book, depth, bookStart = true, prevLoss = null }) {
  const N = played.length
  const plies = []
  let inBook = bookStart
  const cpsWhite = []
  for (let i = 0; i < N; i++) {
    const m = played[i]
    const P = positions[i]
    const Q = positions[i + 1]
    const color = P.turn
    const evB = evals[i]
    const evA = evals[i + 1]
    const before = posScore(evB)
    const after = negate(posScore(evA))
    const best = evB.lines[0]
    const second = evB.lines[1] || null
    const uci = m.from + m.to + (m.promotion || '')
    const isBest = best && best.uci === uci
    inBook = inBook && !!book && book.has(Q.key) && i < 40
    const prev = i > 0 ? played[i - 1] : null
    const recapture = !!(prev && prev.captured && m.captured && prev.to === m.to)
    let sacrifice = null
    let lostMaterial = false
    try {
      const nh = newlyHanging(P.fen, Q.fen, color)
      const top = nh[0]
      if (top) {
        const capturedValue = m.captured ? VALUES[m.captured] : 0
        const net = top.gain - capturedValue
        if (net >= 2 && !(Q.mate)) sacrifice = { value: net, sq: top.sq, type: top.type }
        if (top.gain >= 2) lostMaterial = true
      }
    } catch (e) {
      /* detectors are best effort */
    }
    const prevPly = plies[i - 1]
    const res = classifyMove({
      legalCount: P.legal,
      isBook: inBook,
      isMate: !!Q.mate,
      isBest,
      before,
      after,
      second: second ? second.score : null,
      sacrifice,
      recapture,
      prevOppLoss: prevPly ? prevPly.loss : i === 0 ? prevLoss : null,
      prevWin: prevPly ? 100 - prevPly.wBefore : null,
      lostMaterial,
    })
    const inconsistent = !!isBest && winPct(before) - winPct(after) >= 8 && !Q.mate
    const afterWhite = toWhite(posScore(evA), Q.turn)
    cpsWhite.push(scoreCp(afterWhite))
    plies.push({
      ply: i,
      color,
      san: m.san,
      uci,
      from: m.from,
      to: m.to,
      piece: m.piece,
      captured: m.captured || null,
      fenBefore: P.fen,
      fenAfter: Q.fen,
      cls: res.cls,
      loss: res.loss,
      wBefore: res.wBefore,
      wAfter: res.wAfter,
      acc: moveAccuracy(res.wBefore, res.wAfter),
      scoreBefore: before,
      scoreAfterWhite: afterWhite,
      best: best ? best.uci : null,
      bestPv: best ? best.pv : [],
      bestScore: best ? best.score : null,
      second: second ? { uci: second.uci, score: second.score, pv: second.pv } : null,
      replyPv: evA.lines[0] ? evA.lines[0].pv : [],
      sacrifice,
      phase: phaseOf(safeChess(P.fen), i),
      book: inBook,
      inconsistent,
    })
  }
  const startColor = positions[0].turn
  const accuracy = gameAccuracy(cpsWhite, startColor) || { w: null, b: null }
  const counts = { w: {}, b: {} }
  for (const c of ['w', 'b']) for (const k of CLASS_ORDER) counts[c][k] = 0
  for (const p of plies) counts[p.color][p.cls]++
  const phases = {}
  for (const c of ['w', 'b']) {
    phases[c] = {}
    for (const ph of ['opening', 'middlegame', 'endgame']) {
      const list = plies.filter((p) => p.color === c && p.phase === ph).map((p) => p.acc)
      phases[c][ph] = list.length ? simpleAccuracy(list) : null
    }
  }
  const keyMoments = plies
    .filter((p) => ['brilliant', 'great', 'miss', 'mistake', 'blunder'].includes(p.cls))
    .map((p) => p.ply)
  const initialWhite = toWhite(posScore(evals[0]), positions[0].turn)
  return {
    v: 2,
    depth,
    startFen,
    initialWhite,
    plies,
    accuracy,
    counts,
    phases,
    keyMoments,
    date: Date.now(),
  }
}

/** Compact form stored with a saved game (drops FENs, recomputable). */
export function compactAnalysis(a) {
  return {
    v: a.v,
    depth: a.depth,
    initialWhite: a.initialWhite,
    accuracy: a.accuracy,
    counts: a.counts,
    phases: a.phases,
    keyMoments: a.keyMoments,
    date: a.date,
    plies: a.plies.map((p) => ({
      c: p.cls,
      l: Math.round(p.loss * 1000) / 1000,
      wb: Math.round(p.wBefore * 10) / 10,
      wa: Math.round(p.wAfter * 10) / 10,
      ac: Math.round(p.acc * 10) / 10,
      sa: p.scoreAfterWhite,
      sb: p.scoreBefore,
      b: p.best,
      bp: (p.bestPv || []).slice(0, 10),
      bs: p.bestScore,
      s2: p.second ? { u: p.second.uci, s: p.second.score } : null,
      rp: (p.replyPv || []).slice(0, 8),
      sc: p.sacrifice,
      ph: p.phase,
      bk: p.book ? 1 : 0,
    })),
  }
}

/** Rebuild the full analysis object from the compact form and the moves. */
export function expandAnalysis(compact, startFen, moves) {
  const chess = new Chess(startFen || START_FEN)
  const plies = []
  for (let i = 0; i < compact.plies.length && i < moves.length; i++) {
    const p = compact.plies[i]
    const fenBefore = chess.fen()
    const color = chess.turn()
    const m = playUci(chess, moves[i])
    if (!m) break
    plies.push({
      ply: i,
      color,
      san: m.san,
      uci: moves[i],
      from: m.from,
      to: m.to,
      piece: m.piece,
      captured: m.captured || null,
      fenBefore,
      fenAfter: chess.fen(),
      cls: p.c,
      loss: p.l,
      wBefore: p.wb,
      wAfter: p.wa,
      acc: p.ac,
      scoreAfterWhite: p.sa,
      scoreBefore: p.sb,
      best: p.b,
      bestPv: p.bp || [],
      bestScore: p.bs,
      second: p.s2 ? { uci: p.s2.u, score: p.s2.s } : null,
      replyPv: p.rp || [],
      sacrifice: p.sc,
      phase: p.ph,
      book: !!p.bk,
    })
  }
  return { ...compact, startFen: startFen || START_FEN, plies }
}


/**
 * Quick evaluation of a single move (live feedback while playing).
 * Returns a ply object compatible with explainPly().
 */
export async function analyzeMoveQuick(engine, { fenBefore, uci, depth = 12, book = null, bookStart = false, prevLoss = null, evalBefore = null }) {
  const c = safeChess(fenBefore)
  const P = { fen: c.fen(), key: posKey(c), turn: c.turn(), legal: c.moves().length }
  const m = playUci(c, uci)
  if (!m) return null
  const Q = { fen: c.fen(), key: posKey(c), turn: c.turn(), legal: c.isGameOver() ? 0 : c.moves().length, mate: c.isCheckmate() }
  let evB = evalBefore && evalBefore.d >= depth ? evalBefore : await evalPosition(engine, { fen: P.fen, depth, multipv: 2 })
  evB.d = evB.d || depth
  let evA = await evalPosition(engine, { fen: Q.fen, depth, multipv: 2 })
  evA.d = depth
  let a = buildAnalysis({ startFen: P.fen, positions: [P, Q], played: [m], evals: [evB, evA], book, depth, bookStart, prevLoss })
  let p = a.plies[0]
  if (p.loss >= 0.07 || p.inconsistent || ['brilliant', 'great', 'miss'].includes(p.cls)) {
    const deep = depth + 3
    evB = await evalPosition(engine, { fen: P.fen, depth: deep, multipv: 2 })
    evB.d = deep
    evA = await evalPosition(engine, { fen: Q.fen, depth: deep, multipv: 2 })
    evA.d = deep
    a = buildAnalysis({ startFen: P.fen, positions: [P, Q], played: [m], evals: [evB, evA], book, depth: deep, bookStart, prevLoss })
    p = a.plies[0]
  }
  p.evalAfter = evA
  return p
}
