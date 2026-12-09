// A game against a bot: rules, clocks, bot moves, result and saving.
import { Chess, START_FEN, uciToMove, drawReason } from '../core/chess.js'
import { engines } from '../core/engine.js'
import { chooseBotMove } from './bots.js'
import { bookNext, openingOf, loadOpenings } from '../core/openings.js'
import { uid } from '../core/util.js'
import { store } from '../core/store.js'

export const TIME_CONTROLS = [
  { id: 'none', label: 'Sin reloj', base: null, inc: 0 },
  { id: '3+2', label: '3 + 2', base: 3, inc: 2 },
  { id: '5+3', label: '5 + 3', base: 5, inc: 3 },
  { id: '10+5', label: '10 + 5', base: 10, inc: 5 },
  { id: '15+10', label: '15 + 10', base: 15, inc: 10 },
  { id: '30+0', label: '30 min', base: 30, inc: 0 },
]

export class GameSession {
  constructor({ bot, userColor = 'w', tc = null, training = false, startFen = START_FEN, startMoves = [], practice = null }) {
    this.id = uid('g')
    this.bot = bot
    this.userColor = userColor
    this.botColor = userColor === 'w' ? 'b' : 'w'
    this.tc = tc && tc.base ? { base: tc.base * 60000, inc: (tc.inc || 0) * 1000, id: tc.id } : null
    this.training = training
    this.startFen = startFen
    this.chess = new Chess(startFen)
    this.moves = []
    this.sans = []
    this.result = null
    this.reason = null
    this.clock = this.tc ? { w: this.tc.base, b: this.tc.base } : null
    this.turnStart = null
    this.startedAt = Date.now()
    this.assisted = false // hints or takebacks used
    this.hints = 0
    this.takebacks = 0
    this.thinking = false
    this.listeners = new Set()
    this.evals = {} // ply index -> analysis of position (training mode)
    this.feedback = {} // ply -> classification result
    this.practice = practice // {line:[uci], name} for opening practice
    this.saved = false
    this._timer = null
    this._botToken = 0
    for (const u of startMoves) this.applyUci(u, true)
  }

  on(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  emit(ev, data) {
    for (const fn of [...this.listeners]) {
      try {
        const r = fn(ev, data)
        // async listeners: a rejection must not vanish silently
        if (r && typeof r.catch === 'function') r.catch((e) => console.error('[session]', ev, e))
      } catch (e) {
        console.error('[session]', ev, e)
      }
    }
  }

  get fen() {
    return this.chess.fen()
  }
  get turn() {
    return this.chess.turn()
  }
  get over() {
    return !!this.result
  }
  get userToMove() {
    return !this.over && this.turn === this.userColor
  }

  start() {
    this.turnStart = Date.now()
    this.startTimer()
    this.emit('start')
    if (this.turn === this.botColor) this.botMove()
  }

  startTimer() {
    if (!this.clock || this._timer) return
    this._timer = setInterval(() => this.tick(), 100)
  }
  stopTimer() {
    clearInterval(this._timer)
    this._timer = null
  }

  /** Remaining time for a color, counting the running turn. */
  remaining(color) {
    if (!this.clock) return null
    let t = this.clock[color]
    if (!this.over && this.turn === color && this.turnStart && this.clockRunning()) t -= Date.now() - this.turnStart
    return Math.max(0, t)
  }

  clockRunning() {
    // clocks start after each side has made its first move (common online rule)
    return this.moves.length >= 2
  }

  tick() {
    if (this.over || !this.clock) return
    const c = this.turn
    if (this.remaining(c) <= 0) {
      this.clock[c] = 0
      const opp = c === 'w' ? 'b' : 'w'
      // flag: loss unless the opponent cannot possibly mate
      if (insufficientToMate(this.chess, opp)) this.finish('1/2-1/2', 'tiempo agotado contra material insuficiente')
      else this.finish(c === 'w' ? '0-1' : '1-0', 'tiempo')
      return
    }
    this.emit('tick')
  }

  applyUci(uci, silent = false) {
    const m = this.chess.move(uciToMove(uci))
    if (!m) return null
    this.moves.push(uci)
    this.sans.push(m.san)
    return m
  }

  /** User move; returns the chess.js move or null if illegal. */
  userMove(from, to, promotion) {
    if (!this.userToMove || this.thinking) return null
    let m
    try {
      m = this.chess.move({ from, to, promotion })
    } catch (e) {
      return null
    }
    if (!m) return null
    this.afterMove(m)
    if (!this.over) this.botMove()
    return m
  }

  afterMove(m) {
    const uci = m.from + m.to + (m.promotion || '')
    this.moves.push(uci)
    this.sans.push(m.san)
    const mover = m.color
    // the first move of each side is not timed; afterwards time runs and
    // the increment is added after every move
    if (this.clock && this.moves.length >= 3) {
      this.clock[mover] -= Date.now() - this.turnStart
      this.clock[mover] += this.tc.inc
    }
    this.turnStart = Date.now()
    this.emit('move', m)
    this.checkEnd()
  }

  checkEnd() {
    const c = this.chess
    if (c.isCheckmate()) this.finish(c.turn() === 'w' ? '0-1' : '1-0', 'jaque mate')
    else if (c.isDraw() || c.isStalemate()) this.finish('1/2-1/2', drawReason(c))
  }

  async botMove() {
    if (this.over || this.turn !== this.botColor) return
    const token = ++this._botToken
    this.thinking = true
    this.emit('thinking', true)
    const t0 = Date.now()
    let res = null
    try {
      const eng = await engines.play()
      await loadOpenings().catch(() => {})
      if (token !== this._botToken || this.over) return
      // practice mode: follow the chosen opening line while it lasts
      if (this.practice && this.moves.length < this.practice.line.length) {
        const prefixOk = this.practice.line.slice(0, this.moves.length).every((u, i) => u === this.moves[i])
        if (prefixOk) res = { uci: this.practice.line[this.moves.length], source: 'book' }
      }
      if (!res) {
        res = await chooseBotMove({
          engine: eng,
          fen: this.fen,
          history: this.startFen === START_FEN ? this.moves : ['_'],
          bot: this.bot,
          bookNext,
          clock: this.clock ? { mine: this.remaining(this.botColor), inc: this.tc.inc } : null,
        })
      }
    } catch (e) {
      console.error(e)
      this.emit('error', e)
    }
    if (token !== this._botToken || this.over) return
    // humanlike pause (shorter when the clock is running)
    const minDelay = this.clock ? 250 : res && res.source === 'book' ? 450 : 650
    const jitter = this.clock ? 300 : 700
    const wait = Math.max(0, minDelay + Math.random() * jitter - (Date.now() - t0))
    await new Promise((r) => setTimeout(r, wait))
    if (token !== this._botToken || this.over) return
    this.thinking = false
    this.emit('thinking', false)
    if (!res || !res.uci) return
    let m = null
    try {
      m = this.chess.move(uciToMove(res.uci))
    } catch (e) {
      m = null
    }
    if (!m) {
      // fall back to any legal move (should not happen)
      const legal = this.chess.moves({ verbose: true })
      if (!legal.length) return
      m = this.chess.move(legal[0])
    }
    this.lastBotSource = res.source
    this.lastBotLoss = res.loss || 0
    this.afterMove(m)
  }

  /** Undo the user's last move (and the bot reply). */
  takeback() {
    if (this.over && this.saved) return false
    this._botToken++
    this.thinking = false
    let n = 0
    if (this.turn === this.userColor) n = 2
    else n = 1
    n = Math.min(n, this.moves.length)
    if (n === 0) return false
    for (let i = 0; i < n; i++) {
      this.chess.undo()
      this.moves.pop()
      this.sans.pop()
      delete this.feedback[this.moves.length]
    }
    if (this.result) {
      this.result = null
      this.reason = null
      this.startTimer()
    }
    this.assisted = true
    this.takebacks++
    this.turnStart = Date.now()
    this.emit('takeback')
    if (this.turn === this.botColor) this.botMove()
    return true
  }

  resign() {
    if (this.over) return
    this.finish(this.userColor === 'w' ? '0-1' : '1-0', 'abandono')
  }

  finish(result, reason) {
    if (this.result) return
    this._botToken++
    this.thinking = false
    if (this.clock && this.turnStart && this.clockRunning()) {
      this.clock[this.turn] = Math.max(0, this.clock[this.turn] - (Date.now() - this.turnStart))
    }
    this.result = result
    this.reason = reason
    this.stopTimer()
    this.emit('end', { result, reason })
  }

  /** Score for the user: 1, 0.5, 0 */
  userScore() {
    if (!this.result) return null
    if (this.result === '1/2-1/2') return 0.5
    return (this.result === '1-0') === (this.userColor === 'w') ? 1 : 0
  }

  toRecord() {
    const op = openingOf(this.moves, this.startFen)
    const white = this.userColor === 'w' ? 'Tú' : this.bot.name
    const black = this.userColor === 'b' ? 'Tú' : this.bot.name
    return {
      id: this.id,
      date: this.startedAt,
      endedAt: Date.now(),
      kind: this.practice ? 'practice' : 'bot',
      bot: { id: this.bot.id, name: this.bot.name, elo: this.bot.elo, color: this.bot.color, glyph: this.bot.glyph },
      userColor: this.userColor,
      white,
      black,
      result: this.result || '*',
      reason: this.reason || '',
      startFen: this.startFen,
      moves: this.moves,
      tc: this.tc ? this.tc.id : 'none',
      training: this.training,
      assisted: this.assisted,
      rated: !this.assisted && !this.practice && this.startFen === START_FEN && this.moves.length >= 6,
      opening: op ? { eco: op.eco, es: op.es } : null,
      analysis: null,
      acc: null,
      pgn: this.pgn(),
    }
  }

  pgn() {
    const c = new Chess(this.startFen)
    const d = new Date(this.startedAt)
    c.setHeader('Event', this.practice ? 'Práctica de apertura (Escaque)' : 'Partida contra bot (Escaque)')
    c.setHeader('Site', 'Escaque')
    c.setHeader('Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`)
    c.setHeader('White', this.userColor === 'w' ? store.profile.name || 'Jugador' : `${this.bot.name} (bot ${this.bot.elo})`)
    c.setHeader('Black', this.userColor === 'b' ? store.profile.name || 'Jugador' : `${this.bot.name} (bot ${this.bot.elo})`)
    c.setHeader('Result', this.result || '*')
    if (this.tc) c.setHeader('TimeControl', `${this.tc.base / 1000}+${this.tc.inc / 1000}`)
    if (this.startFen !== START_FEN) {
      c.setHeader('SetUp', '1')
      c.setHeader('FEN', this.startFen)
    }
    for (const u of this.moves) c.move(uciToMove(u))
    return c.pgn()
  }

  dispose() {
    this._botToken++
    this.stopTimer()
    this.listeners.clear()
  }
}

/** True if `color` cannot deliver mate with any sequence (K, K+N, K+B). */
function insufficientToMate(chess, color) {
  let minors = 0
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== color || p.type === 'k') continue
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false
      minors++
    }
  }
  return minors <= 1
}

/** Elo update after a game against a bot. */
export function updateBotRating(rating, botElo, score) {
  const r = rating.r
  const exp = 1 / (1 + Math.pow(10, (botElo - r) / 400))
  const K = rating.n < 10 ? 60 : rating.n < 30 ? 40 : 24
  const nr = Math.round(r + K * (score - exp))
  return { r: Math.max(100, nr), n: rating.n + 1, delta: nr - r }
}
