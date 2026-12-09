// Select a balanced, validated subset of lichess puzzles (CC0).
// Output data/puzzles.json: [[id, fen, uciMoves, rating, themes], ...]
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from '../vendor/chess.mjs'

const raw = JSON.parse(readFileSync(fileURLToPath(new URL('../data/raw_puzzles.json', import.meta.url)), 'utf8'))
const good = raw.filter((p) => p.pop >= 80 && p.rd <= 100 && p.fen && p.moves)

// deterministic pseudo-random order (by id hash) so builds are stable
function h(s) {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619)
  }
  return x >>> 0
}
good.sort((a, b) => h(a.id) - h(b.id))

const quota = {
  600: 420, 700: 420, 800: 460, 900: 460, 1000: 460, 1100: 460, 1200: 420, 1300: 380,
  1400: 360, 1500: 320, 1600: 260, 1700: 220, 1800: 190, 1900: 160, 2000: 130,
  2100: 110, 2200: 90, 2300: 70, 2400: 55, 2500: 45, 2600: 35, 2700: 20,
}
const THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck',
  'hangingPiece', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'hookMate', 'bodenMate',
  'dovetailMate', 'doubleBishopMate', 'deflection', 'attraction', 'capturingDefender', 'intermezzo', 'quietMove',
  'zugzwang', 'sacrifice', 'promotion', 'underPromotion', 'advancedPawn', 'trappedPiece', 'clearance',
  'interference', 'xRayAttack', 'enPassant', 'castling', 'defensiveMove', 'equality', 'attackingF2F7',
  'kingsideAttack', 'queensideAttack', 'exposedKing', 'pawnEndgame', 'rookEndgame', 'bishopEndgame',
  'knightEndgame', 'queenEndgame', 'queenRookEndgame', 'opening',
]

function validate(p) {
  try {
    const c = new Chess(p.fen)
    const mv = p.moves.split(' ')
    for (const u of mv) {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      if (!m) return false
    }
    if (/mate/.test(p.t) && !/mateIn|Mate/.test('') ) {
      // mate themes must end in checkmate
      if (/\bmate\b/.test(p.t) && !c.isCheckmate()) return false
    }
    return true
  } catch (e) {
    return false
  }
}

const chosen = new Map()
const used = {}
for (const p of good) {
  const band = Math.min(2700, Math.max(600, Math.floor(p.r / 100) * 100))
  if ((used[band] || 0) >= (quota[band] || 0)) continue
  if (!validate(p)) continue
  chosen.set(p.id, p)
  used[band] = (used[band] || 0) + 1
}
// guarantee theme coverage for training/lessons
for (const t of THEMES) {
  const re = new RegExp('(^| )' + t + '( |$)')
  const have = [...chosen.values()].filter((p) => re.test(p.t))
  const low = have.filter((p) => p.r <= 1500).length
  const wantLow = 140
  const wantAll = 220
  if (low < wantLow || have.length < wantAll) {
    let addLow = wantLow - low
    let addAll = wantAll - have.length
    for (const p of good) {
      if (addLow <= 0 && addAll <= 0) break
      if (chosen.has(p.id) || !re.test(p.t)) continue
      if (!validate(p)) continue
      if (p.r <= 1500 && addLow > 0) {
        chosen.set(p.id, p)
        addLow--
        addAll--
      } else if (addAll > 0 && addLow <= 0) {
        chosen.set(p.id, p)
        addAll--
      }
    }
  }
}

const out = [...chosen.values()]
  .sort((a, b) => a.r - b.r)
  .map((p) => [p.id, p.fen, p.moves, p.r, p.t.split(' ').filter((x) => !['short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster', 'superGM', 'crushing', 'advantage'].includes(x) || true).join(' ')])
writeFileSync(fileURLToPath(new URL('../data/puzzles.json', import.meta.url)), JSON.stringify(out))
const byBand = {}
for (const p of out) byBand[Math.floor(p[3] / 100) * 100] = (byBand[Math.floor(p[3] / 100) * 100] || 0) + 1
console.log('total', out.length, byBand)
const tc = {}
for (const p of out) for (const t of p[4].split(' ')) tc[t] = (tc[t] || 0) + 1
console.log(Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' '))
