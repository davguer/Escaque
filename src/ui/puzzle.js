// Puzzle runner on top of Board: plays the opponent's moves, checks the
// player's moves against the solution (any mate is accepted on mating
// moves), gives hints and shows the solution.
import { Chess, uciToMove } from '../core/chess.js'
import { debugHook } from '../core/util.js'
import { moveSound, play as playSound } from '../core/sound.js'

export class PuzzleRunner {
  constructor(board, { onState } = {}) {
    this.board = board
    this.onState = onState || (() => {})
    this.board.opts.onMove = (f, t, p) => this.userMove(f, t, p)
    this.p = null
    debugHook('runner', this)
  }

  /**
   * puzzle: {fen, moves:[uci], opponentFirst: bool}
   * lichess format: moves[0] is the opponent's move, then player, opponent...
   */
  load(puzzle, { animateFirst = true } = {}) {
    this.p = puzzle
    this.chess = new Chess(puzzle.fen)
    this.idx = 0
    this.failed = false
    this.solved = false
    this.mistakes = 0
    this.hintLevel = 0
    this.startTs = Date.now()
    this.board.setArrows([])
    this.board.setBadges([])
    this.board.setHighlights([])
    this.board.setPosition(this.chess.fen(), { animate: false })
    this.board.disableMoves()
    if (puzzle.opponentFirst) {
      const first = puzzle.moves[0]
      this.playerColor = this.chess.turn() === 'w' ? 'b' : 'w'
      this.board.setOrientation(this.playerColor)
      setTimeout(() => {
        if (this.p !== puzzle) return
        this.applyMove(first, animateFirst)
        this.idx = 1
        this.enable()
        this.onState('ready')
      }, animateFirst ? 600 : 0)
    } else {
      this.playerColor = this.chess.turn()
      this.board.setOrientation(this.playerColor)
      this.enable()
      setTimeout(() => this.onState('ready'), 0)
    }
  }

  applyMove(uci, animate = true) {
    const m = this.chess.move(uciToMove(uci))
    if (!m) return null
    this.board.setPosition(this.chess.fen(), { lastMove: [m.from, m.to], animate })
    moveSound(m, this.chess.inCheck())
    return m
  }

  enable() {
    if (this.solved) return
    this.board.enableMoves(this.chess.fen(), this.playerColor)
  }

  expected() {
    return this.p.moves[this.idx]
  }

  userMove(from, to, promotion) {
    if (!this.p || this.solved) return
    const exp = this.expected()
    if (!exp) return
    const c2 = new Chess(this.chess.fen())
    let m
    try {
      m = c2.move({ from, to, promotion })
    } catch (e) {
      m = null
    }
    if (!m) return
    const uci = from + to + (m.promotion || '')
    const isLast = this.idx === this.p.moves.length - 1
    const correct = uci === exp || (c2.isCheckmate() && (isLast || this.p.anyMate))
    if (correct) {
      this.chess = c2
      this.board.setPosition(c2.fen(), { lastMove: [from, to], animate: false })
      moveSound(m, c2.inCheck())
      this.idx++
      this.hintLevel = 0
      this.board.setArrows([])
      this.board.setHighlights([])
      if (this.idx >= this.p.moves.length || c2.isCheckmate()) {
        this.solved = true
        this.board.disableMoves()
        playSound('correct')
        this.onState('solved', { failed: this.failed, ms: Date.now() - this.startTs })
        return
      }
      this.board.disableMoves()
      this.onState('good')
      setTimeout(() => {
        if (this.solved || !this.p) return
        this.applyMove(this.p.moves[this.idx])
        this.idx++
        this.enable()
        this.onState('ready')
      }, 380)
    } else {
      this.mistakes++
      this.failed = true
      playSound('wrong')
      // show the wrong move briefly, then take it back
      this.board.setPosition(c2.fen(), { lastMove: [from, to], animate: false })
      this.board.disableMoves()
      this.onState('wrong', { uci, san: m.san })
      setTimeout(() => {
        if (!this.p || this.solved) return
        this.board.setPosition(this.chess.fen(), { animate: true })
        this.enable()
      }, 650)
    }
  }

  hint() {
    if (!this.p || this.solved) return
    const exp = uciToMove(this.expected())
    this.hintLevel++
    this.failed = true
    if (this.hintLevel === 1) this.board.setHighlights([{ sq: exp.from, color: 'rgba(47,109,179,.5)' }])
    else this.board.setArrows([{ from: exp.from, to: exp.to, color: 'hint' }])
    this.onState('hint', { level: this.hintLevel })
  }

  /** Play the rest of the solution automatically. */
  async showSolution() {
    if (!this.p) return
    this.failed = true
    this.board.disableMoves()
    const p = this.p
    while (this.idx < p.moves.length && this.p === p) {
      this.applyMove(p.moves[this.idx])
      this.idx++
      await new Promise((r) => setTimeout(r, 650))
    }
    this.solved = true
    this.onState('shown')
  }

  retry() {
    if (!this.p) return
    const p = this.p
    const failed = this.failed
    this.load(p, { animateFirst: false })
    this.failed = failed
  }

  /** Solution in SAN from the position the player sees. */
  solutionSan() {
    const c = new Chess(this.p.fen)
    const out = []
    this.p.moves.forEach((u, i) => {
      const m = c.move(uciToMove(u))
      if (m && (!this.p.opponentFirst || i > 0)) out.push(m.san)
    })
    return out
  }

  /** FEN the player starts from (after the opponent's first move). */
  playerFen() {
    const c = new Chess(this.p.fen)
    if (this.p.opponentFirst) c.move(uciToMove(this.p.moves[0]))
    return c.fen()
  }
}

// ---- puzzle dataset ----------------------------------------------------------
let data = null
let loading = null
export function loadPuzzles(url = 'data/puzzles.json') {
  if (data) return Promise.resolve(data)
  if (!loading) {
    loading = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('puzzles ' + r.status)
        return r.json()
      })
      .then((d) => {
        data = d.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes.split(' '), opponentFirst: true }))
        return data
      })
      .catch((e) => {
        loading = null
        throw e
      })
  }
  return loading
}

export function puzzlesData() {
  return data
}

export function hashStr(s) {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619)
  }
  return x >>> 0
}

/** The puzzle of the day: deterministic for a date, close to the given rating. */
export function dailyPuzzle(rating, dateKey) {
  if (!data) return null
  const pool = data.filter((p) => Math.abs(p.rating - rating) <= 150 && !p.themes.includes('veryLong'))
  const list = pool.length ? pool : data
  return list[hashStr('daily:' + dateKey) % list.length]
}

/** Deterministic selection of puzzles by theme and rating (for lessons). */
export function pickPuzzles({ theme, min = 0, max = 4000, count = 4, seed = '' }) {
  if (!data) return []
  const pool = data.filter((p) => (!theme || p.themes.includes(theme)) && p.rating >= min && p.rating <= max)
  pool.sort((a, b) => hashStr(seed + a.id) - hashStr(seed + b.id))
  const out = pool.slice(0, count)
  out.sort((a, b) => a.rating - b.rating)
  return out
}

export const THEME_ES = {
  mateIn1: 'Mate en 1',
  mateIn2: 'Mate en 2',
  mateIn3: 'Mate en 3',
  mateIn4: 'Mate en 4',
  mateIn5: 'Mate en 5 o más',
  mate: 'Jaque mate',
  fork: 'Horquilla',
  pin: 'Clavada',
  skewer: 'Enfilada',
  discoveredAttack: 'Ataque a la descubierta',
  doubleCheck: 'Jaque doble',
  hangingPiece: 'Pieza colgada',
  backRankMate: 'Mate del pasillo',
  smotheredMate: 'Mate de la coz',
  anastasiaMate: 'Mate de Anastasia',
  arabianMate: 'Mate árabe',
  hookMate: 'Mate del gancho',
  bodenMate: 'Mate de Boden',
  dovetailMate: 'Mate de la cola de golondrina',
  doubleBishopMate: 'Mate de los dos alfiles',
  deflection: 'Desviación',
  attraction: 'Atracción',
  capturingDefender: 'Eliminar al defensor',
  intermezzo: 'Jugada intermedia',
  quietMove: 'Jugada tranquila',
  zugzwang: 'Zugzwang',
  sacrifice: 'Sacrificio',
  promotion: 'Coronación',
  underPromotion: 'Subpromoción',
  advancedPawn: 'Peón avanzado',
  trappedPiece: 'Pieza atrapada',
  clearance: 'Despeje',
  interference: 'Interferencia',
  xRayAttack: 'Ataque de rayos X',
  enPassant: 'Captura al paso',
  castling: 'Enroque',
  defensiveMove: 'Jugada defensiva',
  equality: 'Igualar',
  attackingF2F7: 'Ataque a f2/f7',
  kingsideAttack: 'Ataque en el flanco de rey',
  queensideAttack: 'Ataque en el flanco de dama',
  exposedKing: 'Rey expuesto',
  pawnEndgame: 'Final de peones',
  rookEndgame: 'Final de torres',
  bishopEndgame: 'Final de alfiles',
  knightEndgame: 'Final de caballos',
  queenEndgame: 'Final de damas',
  queenRookEndgame: 'Final de dama y torre',
  opening: 'Apertura',
  middlegame: 'Medio juego',
  endgame: 'Final',
  short: 'Corto',
  long: 'Largo',
  veryLong: 'Muy largo',
  oneMove: 'Una jugada',
  crushing: 'Aplastante',
  advantage: 'Ventaja',
  master: 'Partida de maestro',
  masterVsMaster: 'Maestro contra maestro',
  superGM: 'Superjugadores',
}
