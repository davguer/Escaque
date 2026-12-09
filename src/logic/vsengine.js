// Play a position against the engine with a goal (mate, win, promote, hold, capture).
// Shared by the lesson pages and the Prácticas section. The engine defends at full
// strength; the user is always the side to move in the starting FEN.
import { Chess, uciToMove } from '../core/chess.js'
import { engines } from '../core/engine.js'
import { evalPosition } from './analyze.js'
import { toWhite } from '../core/uci.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { debugHook } from '../core/util.js'

export const GOAL_TEXT = {
  mate: 'Da jaque mate',
  win: 'Gana: da mate o corona un peón con ventaja',
  promote: 'Corona un peón sin perder la ventaja',
  hold: 'Aguanta las tablas',
  capture: 'Captura el último peón rival',
}

/** Score from the user's point of view: {cp, mate}. */
function userScore(score, turn, userColor) {
  const sc = toWhite(score, turn)
  return userColor === 'w' ? sc : { cp: -(sc.cp ?? 0), mate: sc.mate != null ? -sc.mate : undefined }
}

/**
 * opts: {board, fen, goal, maxMoves, onChange(state), onEnd({ok, msg, userMoves})}
 * Returns {state, chess, restart(), hint(), destroy()}.
 */
export function engineGame({ board, fen, goal, maxMoves, onChange, onEnd }) {
  const userColor = fen.split(' ')[1]
  const c = new Chess(fen)
  const st = { userMoves: 0, over: false, thinking: false, ok: null, userColor }
  let destroyed = false
  let gen = 0 // invalidates pending engine work after a restart

  function render(last) {
    board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null })
    if (!st.over && !st.thinking && c.turn() === userColor) board.enableMoves(c.fen(), userColor)
    else board.disableMoves()
    onChange && onChange(st)
  }

  function end(ok, msg) {
    st.over = true
    st.ok = ok
    st.thinking = false
    playSound(ok ? 'correct' : 'wrong')
    render()
    onEnd && onEnd({ ok, msg, userMoves: st.userMoves })
  }

  function counts() {
    const opp = userColor === 'w' ? 'b' : 'w'
    let oppPawns = 0
    let mine = 0
    for (const row of c.board())
      for (const p of row) {
        if (!p) continue
        if (p.color === opp && p.type === 'p') oppPawns++
        if (p.color === userColor && p.type !== 'k') mine++
      }
    return { oppPawns, mine }
  }

  board.opts.onMove = async (from, to, promo) => {
    if (st.over || st.thinking) return render()
    const my = gen
    let m
    try {
      m = c.move({ from, to, promotion: promo })
    } catch (e) {
      m = null
    }
    if (!m) return render()
    board.setArrows([])
    st.userMoves++
    moveSound(m, c.inCheck())
    render(m)
    if (c.isCheckmate()) return end(true, goal === 'mate' || goal === 'win' ? `¡Jaque mate en ${st.userMoves} jugadas!` : '¡Jaque mate! Todavía mejor de lo que pedía el ejercicio.')
    if (c.isDraw() || c.isStalemate()) {
      if (goal === 'hold') return end(true, '¡Tablas! Era justo lo que buscabas.')
      return end(false, c.isStalemate() ? '¡Ahogado! Son tablas: deja siempre una casilla libre al rey rival.' : 'La partida ha terminado en tablas.')
    }
    if (goal === 'capture') {
      const k = counts()
      if (!k.oppPawns && k.mine) return end(true, `¡Peón capturado en ${st.userMoves} jugadas! Con la dama contra el rey solo, el resto es el mate que ya conoces.`)
    }
    if (m.promotion && (goal === 'promote' || goal === 'win')) {
      const eng = await engines.analysis()
      const ev = await evalPosition(eng, { fen: c.fen(), depth: 14, multipv: 1 })
      if (destroyed || my !== gen) return
      const mine = ev.lines[0] ? userScore(ev.lines[0].score, c.turn(), userColor) : { cp: 0 }
      const good = mine.mate != null ? mine.mate > 0 : mine.cp >= 300
      return end(good, good ? '¡Coronado! Y la nueva dama está a salvo.' : 'Has coronado, pero el rival recupera la ventaja. Prueba otra vez.')
    }
    if (st.userMoves >= maxMoves && goal !== 'hold') return end(false, `Se acabaron las ${maxMoves} jugadas. Inténtalo otra vez con un plan más directo.`)
    st.thinking = true
    render(m)
    const eng = await engines.play()
    const res = await eng.search({ fen: c.fen(), depth: 18, movetime: 600 })
    if (destroyed || my !== gen) return
    st.thinking = false
    const rm = res.bestmove ? c.move(uciToMove(res.bestmove)) : null
    if (rm) moveSound(rm, c.inCheck())
    render(rm)
    if (c.isCheckmate()) return end(false, 'El motor te ha dado mate.')
    if (c.isDraw() || c.isStalemate()) {
      if (goal === 'hold') return end(true, '¡Tablas! Has defendido bien.')
      return end(false, 'La partida ha terminado en tablas.')
    }
    if (goal === 'hold' && st.userMoves >= maxMoves) {
      const ev2 = await evalPosition(eng, { fen: c.fen(), depth: 16, multipv: 1 })
      if (destroyed || my !== gen) return
      const mine2 = ev2.lines[0] ? userScore(ev2.lines[0].score, c.turn(), userColor) : { cp: 0 }
      const held = mine2.mate != null ? mine2.mate > 0 : mine2.cp >= -150
      return end(held, held ? `¡Has aguantado ${maxMoves} jugadas! La posición sigue siendo de tablas.` : 'Has llegado al final, pero tu posición se ha estropeado. Repasa la técnica y prueba otra vez.')
    }
  }

  render()
  debugHook('engineGame', { fen0: fen, chess: c })
  return {
    state: st,
    chess: c,
    restart() {
      gen++
      c.load(fen)
      st.userMoves = 0
      st.over = false
      st.thinking = false
      st.ok = null
      board.setArrows([])
      render()
    },
    async hint() {
      if (st.over || st.thinking) return
      const my = gen
      const eng = await engines.analysis()
      const ev = await evalPosition(eng, { fen: c.fen(), depth: 16, multipv: 1 })
      if (destroyed || my !== gen || st.over || !ev.lines[0]) return
      const m = uciToMove(ev.lines[0].uci)
      board.setArrows([{ from: m.from, to: m.to, color: 'hint' }])
    },
    destroy() {
      destroyed = true
      gen++
    },
  }
}
