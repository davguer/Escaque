// Board-vision helpers for the «piece on an obstacle board» exercises (Heisman,
// Everyone's 2nd Chess Book, 2.1). These boards are not legal chess positions
// (no kings, rows of pawns…), so chess.js can't be used: pieces move by their
// own geometry, every piece blocks, a square holding a piece of the mover's
// colour can't be entered and the only thing that can be captured is the target.

const FILES = 'abcdefgh'
const DIRS = {
  R: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  B: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  Q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  K: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  N: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]],
}
const SLIDES = { R: true, B: true, Q: true, K: false, N: false }

export const sqXY = (sq) => [FILES.indexOf(sq[0]), +sq[1] - 1]
export const xySq = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? FILES[x] + (y + 1) : null)

/** FEN placement → {sq: 'wR', …}. */
export function fenMap(fen) {
  const map = {}
  fen
    .split(' ')[0]
    .split('/')
    .forEach((row, r) => {
      let f = 0
      for (const ch of row) {
        if (/\d/.test(ch)) f += +ch
        else {
          map[FILES[f] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()
          f++
        }
      }
    })
  return map
}

export function mapFen(map) {
  const rows = []
  for (let y = 7; y >= 0; y--) {
    let row = ''
    let empty = 0
    for (let x = 0; x < 8; x++) {
      const p = map[FILES[x] + (y + 1)]
      if (!p) empty++
      else {
        if (empty) row += empty
        empty = 0
        row += p[0] === 'w' ? p[1] : p[1].toLowerCase()
      }
    }
    rows.push(row + (empty ? empty : ''))
  }
  return rows.join('/') + ' w - - 0 1'
}

/** Squares attacked by the pawns of `color` (white pawns attack upwards). */
export function pawnAttacks(map, color = 'w') {
  const out = new Set()
  const dy = color === 'w' ? 1 : -1
  for (const sq in map) {
    if (map[sq] !== color + 'P') continue
    const [x, y] = sqXY(sq)
    for (const dx of [-1, 1]) {
      const t = xySq(x + dx, y + dy)
      if (t) out.add(t)
    }
  }
  return out
}

/**
 * Pseudo-moves of the piece on `from`. Any piece blocks a slide; the piece can
 * land on an empty square or on a piece of the other colour (a capture).
 * `forbidden` squares can't be landed on (they can be slid through).
 */
export function pieceDests(map, from, forbidden = null) {
  const code = map[from]
  if (!code) return []
  const color = code[0]
  const type = code[1]
  const [x0, y0] = sqXY(from)
  const out = []
  for (const [dx, dy] of DIRS[type] || []) {
    let x = x0 + dx
    let y = y0 + dy
    while (true) {
      const t = xySq(x, y)
      if (!t) break
      const p = map[t]
      if (p && p[0] === color) break
      if (!forbidden || !forbidden.has(t)) out.push(t)
      if (p || !SLIDES[type]) break
      x += dx
      y += dy
    }
  }
  return out
}

/** Moves the piece from → to in a copy of the map. */
export function moved(map, from, to) {
  const m = { ...map }
  m[to] = m[from]
  delete m[from]
  return m
}

/**
 * Shortest routes for the piece on `from` to reach `target`, passing only through
 * empty squares (the target may hold an enemy piece: that is the capture).
 * Returns {dist, paths} with every shortest path as a list of squares (start
 * excluded) — capped at `maxPaths`. dist = Infinity if unreachable.
 */
export function shortestRoutes(map, from, target, { forbidden = null, maxPaths = 500 } = {}) {
  const base = { ...map }
  const piece = base[from]
  delete base[from]
  const step = (sq) => {
    const m = { ...base, [sq]: piece }
    return pieceDests(m, sq, forbidden).filter((t) => t === target || !base[t])
  }
  const dist = { [from]: 0 }
  const q = [from]
  while (q.length) {
    const s = q.shift()
    if (s === target) break
    for (const t of step(s)) {
      if (dist[t] != null) continue
      dist[t] = dist[s] + 1
      if (t !== target) q.push(t)
    }
  }
  if (dist[target] == null) return { dist: Infinity, paths: [] }
  const D = dist[target]
  const paths = []
  const walk = (s, acc) => {
    if (paths.length >= maxPaths) return
    if (s === target) return paths.push(acc)
    for (const t of step(s)) if (dist[t] === dist[s] + 1 && (t === target || dist[t] < D)) walk(t, [...acc, t])
  }
  walk(from, [])
  return { dist: D, paths }
}

/** Every square the piece on `sq` controls (for the «force field» exercise). */
export function forceField(map, sq) {
  return pieceDests(map, sq)
}

// ---------------------------------------------------------- random boards ----
const rnd = (n) => Math.floor(Math.random() * n)
const randSq = () => FILES[rnd(8)] + (1 + rnd(8))

/**
 * «Caza del peón» (2.1, #1 and #2): a white piece and a black pawn on an empty
 * board, optionally with white pawns as obstacles. Always reachable, at least
 * `minDist` moves away.
 */
export function randomHunt(type, { obstacles = 0, minDist = 1, maxDist = 6 } = {}) {
  for (let tries = 0; tries < 500; tries++) {
    const map = {}
    const from = randSq()
    map[from] = 'w' + type
    let target
    do target = randSq()
    while (map[target])
    map[target] = 'bP'
    for (let i = 0; i < obstacles; i++) {
      const s = randSq()
      if (!map[s]) map[s] = 'wP'
    }
    const r = shortestRoutes(map, from, target, { maxPaths: 50 })
    if (r.dist >= minDist && r.dist <= maxDist) return { fen: mapFen(map), from, target, dist: r.dist }
  }
  return null
}

/** «Campos de fuerza» (2.1, #3): a piece with a few pawns of both colours around it. */
export function randomField(type, { pawns = 3 } = {}) {
  for (let tries = 0; tries < 200; tries++) {
    const map = {}
    const sq = randSq()
    map[sq] = 'w' + type
    for (let i = 0; i < pawns; i++) {
      const s = randSq()
      if (!map[s]) map[s] = Math.random() < 0.5 ? 'wP' : 'bP'
    }
    const dests = forceField(map, sq)
    if (dests.length >= 3) return { fen: mapFen(map), sq, dests }
  }
  return null
}
