// Chess helpers on top of chess.js
import { Chess } from '../../vendor/chess.mjs'
export { Chess }

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
export const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const NAMES = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' }
export const NAMES_ART = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' }
export const FILES = 'abcdefgh'

export function uciToMove(uci) {
  if (!uci) return null
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }
}

export function moveToUci(m) {
  return m.from + m.to + (m.promotion || '')
}

export function safeChess(fen) {
  try {
    return new Chess(fen)
  } catch (e) {
    return null
  }
}

/** Play a UCI move on a chess.js instance; returns the move object or null. */
export function playUci(chess, uci) {
  try {
    return chess.move(uciToMove(uci))
  } catch (e) {
    return null
  }
}

export function uciToSan(fen, uci) {
  const c = safeChess(fen)
  if (!c) return uci
  const m = playUci(c, uci)
  return m ? m.san : uci
}

/** Convert a PV in UCI to SAN, stopping at the first illegal move. */
export function pvToSan(fen, pv, max = 12) {
  const c = safeChess(fen)
  if (!c) return []
  const out = []
  for (const u of pv.slice(0, max)) {
    const m = playUci(c, u)
    if (!m) break
    out.push(m.san)
  }
  return out
}

/** Like pvToSan but also returns the verbose moves and resulting fens. */
export function playLine(fen, pv, max = 20) {
  const c = safeChess(fen)
  const moves = []
  if (!c) return moves
  for (const u of pv.slice(0, max)) {
    const before = c.fen()
    const m = playUci(c, u)
    if (!m) break
    moves.push({ ...m, fenBefore: before, fenAfter: c.fen() })
  }
  return moves
}

export function sanToUci(fen, san) {
  const c = safeChess(fen)
  if (!c) return null
  try {
    const m = c.move(san)
    return m ? moveToUci(m) : null
  } catch (e) {
    return null
  }
}

/** 12-hex-digit position key compatible with data/openings.json */
export function posKey(chess) {
  return chess.hash().padStart(16, '0').slice(0, 12)
}

export function material(chess) {
  let w = 0
  let b = 0
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p) continue
      if (p.color === 'w') w += VALUES[p.type]
      else b += VALUES[p.type]
    }
  }
  return { w, b }
}

/** Count of non-pawn, non-king pieces (both sides). */
export function majorsMinors(chess) {
  let n = 0
  for (const row of chess.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') n++
  return n
}

export function opposite(c) {
  return c === 'w' ? 'b' : 'w'
}

export function squareOf(file, rank) {
  return FILES[file] + (rank + 1)
}

export function sqCoords(sq) {
  return [sq.charCodeAt(0) - 97, parseInt(sq[1], 10) - 1]
}

/** Build a FEN with the other side to move (null move). Null if illegal. */
export function nullMoveFen(fen) {
  const parts = fen.split(' ')
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  const f = parts.join(' ')
  const c = safeChess(f)
  if (!c) return null
  // the side that just "passed" must not be giving check to the side to move
  // illegal if the side NOT to move is in check
  const other = parts[1] === 'w' ? 'b' : 'w'
  const kingSq = findKing(c, other)
  if (kingSq && c.isAttacked(kingSq, parts[1])) return null
  return f
}

export function findKing(chess, color) {
  const sqs = chess.findPiece({ type: 'k', color })
  return sqs && sqs[0]
}

/** Game phase heuristic: 'opening' | 'middlegame' | 'endgame' */
export function phaseOf(chess, ply) {
  const mm = majorsMinors(chess)
  if (mm <= 6) return 'endgame'
  if (ply <= 20 && mm >= 12) {
    // back ranks still crowded?
    const b = chess.board()
    let backW = 0
    let backB = 0
    for (const p of b[7]) if (p && p.color === 'w') backW++
    for (const p of b[0]) if (p && p.color === 'b') backB++
    if (backW >= 4 || backB >= 4) return 'opening'
  }
  return 'middlegame'
}

export function gameResultText(chess) {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0'
  if (chess.isDraw() || chess.isStalemate()) return '1/2-1/2'
  return '*'
}

export function drawReason(chess) {
  if (chess.isStalemate()) return 'ahogado'
  if (chess.isInsufficientMaterial()) return 'material insuficiente'
  if (chess.isThreefoldRepetition()) return 'triple repetición'
  if (chess.isDrawByFiftyMoves()) return 'regla de los 50 movimientos'
  return 'tablas'
}
