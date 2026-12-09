// Static tactical detectors used by the automatic coach: static exchange
// evaluation, hanging pieces, forks, pins, skewers, discovered attacks.
import { Chess, VALUES, opposite, findKing, safeChess } from '../core/chess.js'

const DIRS_DIAG = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
]
const DIRS_ORTH = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
]

const sqName = (f, r) => String.fromCharCode(97 + f) + (r + 1)
const coords = (sq) => [sq.charCodeAt(0) - 97, parseInt(sq[1], 10) - 1]
const val = (t) => (t === 'k' ? 100 : VALUES[t])

/** Map square -> {type,color} from a chess.js instance. */
export function pieceMap(chess) {
  const m = {}
  const b = chess.board()
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = b[r][f]
      if (p) m[p.square] = { type: p.type, color: p.color }
    }
  }
  return m
}

/**
 * Static exchange evaluation: material `side` wins by starting a capture
 * sequence on `sq` (>= 0 means the capture sequence is at least even).
 * Returns 0 when `side` cannot capture there.
 */
export function see(chess, sq, side) {
  const c = new Chess(chess.fen())
  const target = c.get(sq)
  if (!target || target.color === side) return 0
  const gain = [val(target.type)]
  let d = 0
  let cur = side
  for (;;) {
    let atts = c.attackers(sq, cur)
    if (!atts.length) break
    // least valuable attacker
    atts = atts.map((a) => ({ sq: a, p: c.get(a) })).filter((a) => a.p)
    atts.sort((a, b) => val(a.p.type) - val(b.p.type))
    const a = atts[0]
    if (a.p.type === 'k' && c.attackers(sq, opposite(cur)).length > 0) break
    d++
    gain[d] = val(a.p.type === 'p' && (sq[1] === '8' || sq[1] === '1') ? 'q' : a.p.type) - gain[d - 1]
    if (Math.max(-gain[d - 1], gain[d]) < 0) break
    c.remove(a.sq)
    c.remove(sq)
    c.put(a.p, sq)
    cur = opposite(cur)
  }
  while (--d > 0) gain[d - 1] = -Math.max(-gain[d - 1], gain[d])
  if (gain.length === 1) return 0 // no capture possible
  return gain[0]
}

/** True if `side` has any attacker on `sq`. */
export function attacked(chess, sq, side) {
  return chess.attackers(sq, side).length > 0
}

/**
 * Pieces of `color` that the opponent can win by capture (SEE > 0).
 * Returns [{sq, type, gain}], biggest gain first. Kings are ignored.
 */
export function hangingPieces(chess, color) {
  const out = []
  const opp = opposite(color)
  const pm = pieceMap(chess)
  for (const sq in pm) {
    const p = pm[sq]
    if (p.color !== color || p.type === 'k') continue
    if (!attacked(chess, sq, opp)) continue
    const g = see(chess, sq, opp)
    if (g > 0) out.push({ sq, type: p.type, gain: g, defended: attacked(chess, sq, color) })
  }
  out.sort((a, b) => b.gain - a.gain)
  return out
}

/** Squares attacked by the piece standing on `from` (enemy-occupied only). */
export function targetsOf(chess, from) {
  const p = chess.get(from)
  if (!p) return []
  const out = []
  const pm = pieceMap(chess)
  for (const sq in pm) {
    const q = pm[sq]
    if (q.color === p.color) continue
    if (chess.attackers(sq, p.color).includes(from)) out.push({ sq, type: q.type })
  }
  return out
}

/**
 * Fork by the piece on `from`: it attacks at least two valuable targets
 * (the king, a piece worth more than itself, or an undefended piece).
 */
export function forkAt(chess, from) {
  const p = chess.get(from)
  if (!p) return null
  const opp = opposite(p.color)
  const t = targetsOf(chess, from).filter((x) => {
    if (x.type === 'k') return true
    if (x.type === 'p') return false
    if (val(x.type) > val(p.type)) return true
    return !attacked(chess, x.sq, opp)
  })
  if (t.length >= 2) return { from, piece: p.type, targets: t }
  return null
}

function rayWalk(pm, f, r, df, dr) {
  const hits = []
  let x = f + df
  let y = r + dr
  while (x >= 0 && x < 8 && y >= 0 && y < 8) {
    const s = sqName(x, y)
    if (pm[s]) {
      hits.push({ sq: s, ...pm[s] })
      if (hits.length === 2) break
    }
    x += df
    y += dr
  }
  return hits
}

/**
 * Pins and skewers created by sliders of `color`.
 * pin: front piece less valuable than the one behind (or king behind).
 * skewer: front piece is the king or more valuable than the one behind.
 */
export function linesOf(chess, color) {
  const pm = pieceMap(chess)
  const pins = []
  const skewers = []
  for (const s in pm) {
    const p = pm[s]
    if (p.color !== color || !['b', 'r', 'q'].includes(p.type)) continue
    const [f, r] = coords(s)
    const dirs = p.type === 'b' ? DIRS_DIAG : p.type === 'r' ? DIRS_ORTH : [...DIRS_DIAG, ...DIRS_ORTH]
    for (const [df, dr] of dirs) {
      const hits = rayWalk(pm, f, r, df, dr)
      if (hits.length < 2) continue
      const [a, b] = hits
      if (a.color === color || b.color === color) continue
      const bWorth = b.type === 'k' || val(b.type) > val(p.type) || !attacked(chess, b.sq, b.color)
      if (a.type !== 'k' && (b.type === 'k' || (val(b.type) > val(a.type) && bWorth))) {
        pins.push({ by: s, piece: p.type, pinned: a.sq, pinnedType: a.type, behind: b.sq, behindType: b.type, absolute: b.type === 'k' })
      } else if ((a.type === 'k' || val(a.type) > val(b.type)) && b.type !== 'p' && bWorth) {
        skewers.push({ by: s, piece: p.type, front: a.sq, frontType: a.type, back: b.sq, backType: b.type })
      }
    }
  }
  return { pins, skewers }
}

/**
 * Discovered attacks produced by moving a piece away from `from`:
 * compares slider targets of `color` before and after.
 */
export function discoveredAttacks(fenBefore, fenAfter, from, movedTo) {
  const before = safeChess(fenBefore)
  const after = safeChess(fenAfter)
  if (!before || !after) return []
  const mover = before.get(from)
  if (!mover) return []
  const color = mover.color
  const opp = opposite(color)
  const pmA = pieceMap(after)
  const out = []
  for (const s in pmA) {
    const p = pmA[s]
    if (p.color !== color || s === movedTo || !['b', 'r', 'q'].includes(p.type)) continue
    const [f, r] = coords(s)
    const dirs = p.type === 'b' ? DIRS_DIAG : p.type === 'r' ? DIRS_ORTH : [...DIRS_DIAG, ...DIRS_ORTH]
    for (const [df, dr] of dirs) {
      // does this ray pass through `from`?
      let x = f + df
      let y = r + dr
      let passes = false
      let target = null
      while (x >= 0 && x < 8 && y >= 0 && y < 8) {
        const q = sqName(x, y)
        if (q === from) passes = true
        if (pmA[q]) {
          target = { sq: q, ...pmA[q] }
          break
        }
        x += df
        y += dr
      }
      if (passes && target && target.color === opp) {
        if (target.type === 'k' || val(target.type) > val(p.type) || !attacked(after, target.sq, opp)) {
          out.push({ by: s, piece: p.type, target: target.sq, targetType: target.type, check: target.type === 'k' })
        }
      }
    }
  }
  return out
}

/** Number of pieces giving check to the side to move. */
export function checkers(chess) {
  const turn = chess.turn()
  const k = findKing(chess, turn)
  if (!k) return []
  return chess.attackers(k, opposite(turn))
}

/** Undeveloped minor pieces of `color` (still on their initial squares). */
export function undevelopedMinors(chess, color) {
  const home = color === 'w' ? ['b1', 'g1', 'c1', 'f1'] : ['b8', 'g8', 'c8', 'f8']
  const kinds = { b1: 'n', g1: 'n', c1: 'b', f1: 'b', b8: 'n', g8: 'n', c8: 'b', f8: 'b' }
  return home.filter((s) => {
    const p = chess.get(s)
    return p && p.color === color && p.type === kinds[s]
  })
}

export function hasCastled(chess, color) {
  const k = findKing(chess, color)
  if (!k) return false
  return color === 'w' ? ['g1', 'c1', 'b1', 'h1'].includes(k) : ['g8', 'c8', 'b8', 'h8'].includes(k)
}

/** Back-rank weakness: king on its first rank boxed in by its own pawns. */
export function backRankWeak(chess, color) {
  const k = findKing(chess, color)
  if (!k) return false
  const rank = color === 'w' ? '1' : '8'
  if (k[1] !== rank) return false
  const [f] = coords(k)
  const up = color === 'w' ? 1 : -1
  const r = parseInt(rank, 10) - 1
  for (const df of [-1, 0, 1]) {
    const x = f + df
    if (x < 0 || x > 7) continue
    const s = sqName(x, r + up)
    const p = chess.get(s)
    if (!p || p.color !== color) {
      // an escape square exists if it is not attacked
      if (!attacked(chess, s, opposite(color))) return false
    }
  }
  return true
}

/** Mobility: number of legal moves for `color` (null move if needed). */
export function mobility(fen, color) {
  const parts = fen.split(' ')
  parts[1] = color
  parts[3] = '-'
  const c = safeChess(parts.join(' '))
  if (!c) return 0
  try {
    return c.moves().length
  } catch (e) {
    return 0
  }
}

export const CENTER = ['d4', 'e4', 'd5', 'e5']
export const EXT_CENTER = ['c3', 'd3', 'e3', 'f3', 'c4', 'f4', 'c5', 'f5', 'c6', 'd6', 'e6', 'f6']
