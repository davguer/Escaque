// Move classification (chess.com-style categories, expected-points
// thresholds) and accuracy (lichess public formula).

export const CLASSES = {
  brilliant: { label: 'Brillante', short: '!!', color: 'var(--c-brilliant)', order: 0 },
  great: { label: 'Gran jugada', short: '!', color: 'var(--c-great)', order: 1 },
  best: { label: 'Mejor', short: '★', color: 'var(--c-best)', order: 2 },
  excellent: { label: 'Excelente', short: '👍', color: 'var(--c-excellent)', order: 3 },
  good: { label: 'Buena', short: '✓', color: 'var(--c-good)', order: 4 },
  book: { label: 'Libro', short: '📖', color: 'var(--c-book)', order: 5 },
  forced: { label: 'Forzada', short: '→', color: 'var(--c-forced)', order: 6 },
  inaccuracy: { label: 'Imprecisión', short: '?!', color: 'var(--c-inaccuracy)', order: 7 },
  mistake: { label: 'Error', short: '?', color: 'var(--c-mistake)', order: 8 },
  miss: { label: 'Ocasión perdida', short: '✗', color: 'var(--c-miss)', order: 9 },
  blunder: { label: 'Error grave', short: '??', color: 'var(--c-blunder)', order: 10 },
}

export const CLASS_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder']

// chess.com Classification V2, expected points lost (upper bounds)
export const THRESHOLDS = { excellent: 0.02, good: 0.05, inaccuracy: 0.1, mistake: 0.2 }

const MATE_CP = 1000 // lichess caps evaluations at +-10 pawns

/** Centipawns (mover POV) from a score object. */
export function scoreCp(score) {
  if (!score) return 0
  if (score.mate != null) {
    if (score.mate === 0) return -MATE_CP
    return score.mate > 0 ? MATE_CP : -MATE_CP
  }
  return Math.max(-MATE_CP, Math.min(MATE_CP, score.cp))
}

/** Lichess win percentage (0-100) from a centipawn value. */
export function winPctFromCp(cp) {
  const c = Math.max(-MATE_CP, Math.min(MATE_CP, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

export function winPct(score) {
  return winPctFromCp(scoreCp(score))
}

/** Lichess per-move accuracy from win% before/after (mover POV). */
export function moveAccuracy(before, after) {
  if (after >= before) return 100
  const diff = before - after
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * diff) - 3.166924740191411 + 1
  return Math.max(0, Math.min(100, raw))
}

function stdev(xs) {
  const n = xs.length
  if (!n) return 0
  const m = xs.reduce((a, b) => a + b, 0) / n
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / n)
}

/**
 * Game accuracy per color following lichess' AccuracyPercent.gameAccuracy:
 * mean of the volatility-weighted mean and the harmonic mean.
 * cpsWhite: centipawn evals (white POV) AFTER each ply, mates already capped.
 */
export function gameAccuracy(cpsWhite, startColor = 'w') {
  const all = [15, ...cpsWhite].map(winPctFromCp)
  const n = cpsWhite.length
  if (n < 2) return null
  const ws = Math.max(2, Math.min(8, Math.floor(n / 10)))
  const windows = []
  const first = all.slice(0, ws)
  for (let i = 0; i < Math.min(ws, all.length) - 2; i++) windows.push(first)
  for (let i = 0; i + ws <= all.length; i++) windows.push(all.slice(i, i + ws))
  const weights = windows.map((w) => Math.max(0.5, Math.min(12, stdev(w))))
  const per = { w: [], b: [] }
  for (let i = 0; i < all.length - 1; i++) {
    const color = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b'
    const p = all[i]
    const q = all[i + 1]
    const acc = color === 'w' ? moveAccuracy(p, q) : moveAccuracy(100 - p, 100 - q)
    per[color].push([acc, weights[i] ?? 0.5])
  }
  const res = {}
  for (const c of ['w', 'b']) {
    const xs = per[c]
    if (!xs.length) {
      res[c] = null
      continue
    }
    const wsum = xs.reduce((a, [, w]) => a + w, 0)
    const weighted = xs.reduce((a, [x, w]) => a + x * w, 0) / (wsum || 1)
    const harm = xs.some(([x]) => x === 0) ? 0 : xs.length / xs.reduce((a, [x]) => a + 1 / x, 0)
    res[c] = (weighted + harm) / 2
  }
  return res
}

/** Average of per-move accuracies (simple), used for phase accuracy. */
export function simpleAccuracy(list) {
  if (!list.length) return null
  const harm = list.some((x) => x === 0) ? 0 : list.length / list.reduce((a, x) => a + 1 / x, 0)
  const mean = list.reduce((a, b) => a + b, 0) / list.length
  return (harm + mean) / 2
}

/**
 * Classify one move.
 * ctx: {
 *   legalCount, isBook, isMate (move delivers mate), isBest (played == engine best),
 *   before: score of the position before the move (mover POV, best play),
 *   after:  score after the move (mover POV),
 *   second: score of the 2nd best move (mover POV) or null,
 *   playedLineScore: score of the played move from the MultiPV of the position before (or null),
 *   sacrifice: {value} | null (piece left en prise by the move),
 *   recapture: bool (captures on the square the opponent just captured on),
 *   prevOppLoss: expected points the opponent lost on their last move (or null),
 *   prevWin: win% (mover POV) before the opponent's last move (or null),
 *   lostMaterial: bool (the move itself leaves material hanging)
 * }
 * Returns {cls, loss, wBefore, wAfter}
 */
export function classifyMove(ctx) {
  // `after` comes from a direct search of the resulting position, which is
  // one ply deeper than the multipv line of the previous search.
  let afterScore = ctx.after
  if (ctx.isMate) afterScore = { mate: 1 }
  let wAfter = winPct(afterScore)
  let wBefore = Math.max(winPct(ctx.before), wAfter)
  if (ctx.isBest) wBefore = wAfter
  const loss = Math.max(0, (wBefore - wAfter) / 100)
  const base = { loss, wBefore, wAfter }

  if (ctx.legalCount === 1) return { ...base, cls: 'forced' }
  if (ctx.isBook && loss <= THRESHOLDS.good) return { ...base, cls: 'book' }

  let cls
  if (ctx.isBest || loss <= 0.0005) cls = 'best'
  else if (loss <= THRESHOLDS.excellent) cls = 'excellent'
  else if (loss <= THRESHOLDS.good) cls = 'good'
  else if (loss <= THRESHOLDS.inaccuracy) cls = 'inaccuracy'
  else if (loss <= THRESHOLDS.mistake) cls = 'mistake'
  else cls = 'blunder'

  const w2 = ctx.second ? winPct(ctx.second) : null
  // Brilliant: a good piece sacrifice that is best or nearly best, without
  // ending up worse and without being completely winning already (unless
  // the sacrifice is the only way to keep the win).
  if ((cls === 'best' || cls === 'excellent') && ctx.sacrifice && ctx.sacrifice.value >= 2 && !ctx.recapture) {
    const onlyWin = w2 != null && w2 < wAfter - 15
    if (wAfter >= 45 && (wBefore < 92 || onlyWin)) return { ...base, cls: 'brilliant' }
  }

  // Great: the only good move, or the move that turns the game.
  if (cls === 'best' && w2 != null && !ctx.recapture && ctx.legalCount > 1) {
    const gap = (wAfter - w2) / 100
    const oppErred = ctx.prevOppLoss != null && ctx.prevOppLoss >= 0.1
    const need = oppErred ? 0.1 : 0.15
    const contested = wBefore > 8 && wBefore < 96
    if (gap >= need && contested) return { ...base, cls: 'great' }
  }

  // Miss: the opponent's mistake handed over a winning chance and the move
  // lets it slip (without the move itself hanging material).
  if ((cls === 'mistake' || cls === 'blunder' || cls === 'inaccuracy') && loss >= 0.1) {
    const oppErred = ctx.prevOppLoss != null && ctx.prevOppLoss >= 0.1
    if (oppErred && wBefore >= 65 && wAfter <= wBefore - 12 && !ctx.lostMaterial) {
      return { ...base, cls: 'miss' }
    }
  }
  return { ...base, cls }
}

/** Format a score for display (white POV by default): +1.2, -0.4, M3, -M2 */
export function fmtScore(score, digits = 1) {
  if (!score) return '–'
  if (score.mate != null) {
    if (Math.abs(score.mate) < 1) return '#'
    return (score.mate > 0 ? 'M' : '-M') + Math.abs(score.mate)
  }
  const v = score.cp / 100
  const s = Math.abs(v) < 0.05 ? '0.0' : (v > 0 ? '+' : '') + v.toFixed(digits)
  return s.replace('.', ',')
}

export function fmtPawns(cp) {
  const v = cp / 100
  return ((v > 0 ? '+' : '') + v.toFixed(1)).replace('.', ',')
}
