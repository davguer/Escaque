// Analysis board: free moves for both sides, live Stockfish lines (MultiPV),
// FEN/PGN import, full-game review of imported games and play-from-here.
import { h, clear, uid } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { engines } from '../core/engine.js'
import { Board } from '../ui/board.js'
import { Chess, uciToMove, pvToSan, START_FEN, safeChess } from '../core/chess.js'
import { toWhite } from '../core/uci.js'
import { fmtScore } from '../logic/classify.js'
import { loadOpenings, openingOf } from '../core/openings.js'
import { moveSound } from '../core/sound.js'
import { EvalBar, moveList, scrollToCurrent, iconBtn, btn, modal, toast, sanNode, seg } from '../ui/components.js'
import { GameSession } from '../logic/session.js'
import { recommendedBot } from './play.js'
import { BOTS } from '../logic/bots.js'

export function mount(root, params = {}) {
  const view = h('div.view')
  root.appendChild(view)
  let startFen = params.fen && !params.moves ? params.fen : START_FEN
  let moves = params.moves ? [...params.moves] : [] // uci
  let ply = moves.length
  let engineOn = true
  let destroyed = false
  let searchToken = 0
  let lines = []
  view.appendChild(
    h(
      'div.view-head',
      h('div', h('h1', 'Tablero de análisis'), h('p', 'Mueve libremente las piezas de los dos bandos y mira qué opina Stockfish. Puedes pegar un FEN o el PGN de una partida jugada fuera de la app.')),
      h('div.btn-row', btn('Cargar FEN o PGN', () => loadDialog(), { icon: 'upload' }), btn('Revisar como partida', () => reviewIt(), { icon: 'analysis' }), btn('Jugar desde aquí', () => playFromHere(), { icon: 'play' })),
    ),
  )
  const stage = h('div.stage.with-eval')
  view.appendChild(stage)
  const col = h('div.board-col')
  const evalBar = new EvalBar()
  col.appendChild(evalBar.el)
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.appendChild(boardEl)
  col.appendChild(stack)
  stage.appendChild(col)
  const s = store.profile.settings
  const board = new Board(boardEl, { coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: s.autoQueen, onMove: (f, t, p) => onMove(f, t, p) })
  const side = h('div.side')
  stage.appendChild(side)
  const enginePanel = h('div.panel')
  const engHead = h('div.spread', { style: { padding: '10px 14px 0' } })
  const engBody = h('div.panel-body.stack', { style: { gap: '6px' } })
  enginePanel.append(engHead, engBody)
  side.appendChild(enginePanel)
  const movesPanel = h('div.panel.panel-grow')
  const movesBody = h('div.panel-body', { style: { flex: '1 1 auto' } })
  const nav = h('div.nav-row')
  movesPanel.append(movesBody, nav)
  side.appendChild(movesPanel)
  const openingEl = h('p.muted', { style: { padding: '0 14px' } })

  function chessAt(k) {
    const c = new Chess(startFen)
    for (let i = 0; i < k; i++) c.move(uciToMove(moves[i]))
    return c
  }

  function render(animate = true) {
    const c = chessAt(ply)
    const last = ply > 0 ? uciToMove(moves[ply - 1]) : null
    board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null, animate })
    board.enableMoves(c.fen())
    renderMoves()
    renderEngineHead()
    analyse(c)
    loadOpenings()
      .then(() => {
        const op = openingOf(moves.slice(0, ply), startFen)
        openingEl.textContent = op ? `${op.eco} · ${op.es}` : ''
      })
      .catch(() => {})
  }

  function renderMoves() {
    clear(movesBody)
    movesBody.appendChild(openingEl)
    const c = new Chess(startFen)
    const plies = moves.map((u) => {
      const color = c.turn()
      const m = c.move(uciToMove(u))
      return { san: m.san, color }
    })
    if (!plies.length) movesBody.appendChild(h('p.faint', { style: { padding: '0 14px' } }, 'Haz una jugada en el tablero.'))
    else movesBody.appendChild(moveList(plies, ply - 1, (i) => go(i + 1), { startColor: startFen.split(' ')[1], startNumber: parseInt(startFen.split(' ')[5] || '1', 10) }))
    scrollToCurrent(movesBody)
    clear(nav).append(
      iconBtn('first', 'Inicio', () => go(0)),
      iconBtn('prev', 'Anterior', () => go(ply - 1)),
      iconBtn('next', 'Siguiente', () => go(ply + 1)),
      iconBtn('last', 'Final', () => go(moves.length)),
      iconBtn('flip', 'Girar', () => {
        board.flip()
        evalBar.set(lastScore, board.orientation)
      }),
      iconBtn('trash', 'Borrar desde aquí', () => {
        moves = moves.slice(0, ply)
        render(false)
      }),
    )
  }

  function renderEngineHead() {
    clear(engHead).append(
      h('strong', 'Stockfish 17.1'),
      h(
        'label.check',
        { for: 'eng-toggle', style: { fontSize: 'var(--fs-sm)' } },
        h('input#eng-toggle', {
          type: 'checkbox',
          checked: engineOn,
          on: {
            change: (e) => {
              engineOn = e.target.checked
              render(false)
            },
          },
        }),
        'Motor',
      ),
    )
  }

  let lastScore = null
  async function analyse(c) {
    const token = ++searchToken
    clear(engBody)
    board.setArrows([])
    if (!engineOn) {
      engBody.appendChild(h('p.faint', 'Motor apagado.'))
      evalBar.set(null, board.orientation)
      return
    }
    if (c.isGameOver()) {
      const txt = c.isCheckmate() ? 'Jaque mate.' : 'Tablas.'
      engBody.appendChild(h('p', txt))
      lastScore = c.isCheckmate() ? { mate: c.turn() === 'w' ? -0.5 : 0.5 } : { cp: 0 }
      evalBar.set(lastScore, board.orientation)
      return
    }
    engBody.appendChild(h('p.faint', h('span.spinner', { style: { width: '12px', height: '12px', borderWidth: '2px' } }), ' Calculando…'))
    const eng = await engines.analysis()
    if (token !== searchToken || destroyed) return
    eng.cancelAll()
    const fen = c.fen()
    const turn = c.turn()
    const draw = (ls) => {
      if (token !== searchToken || destroyed) return
      lines = ls
      clear(engBody)
      const top = ls[0]
      if (top) {
        lastScore = toWhite(top.score, turn)
        evalBar.set(lastScore, board.orientation)
      }
      ls.slice(0, 3).forEach((l, i) => {
        const sans = pvToSan(fen, l.pv, 10)
        const row = h('button.eng-line', { type: 'button', on: { click: () => playLineMove(l.pv[0]) } }, h('span.eng-score.num', fmtScore(toWhite(l.score, turn))), h('span.eng-pv'))
        const pvEl = row.querySelector('.eng-pv')
        let mvn = parseInt(fen.split(' ')[5] || '1', 10)
        let col = turn
        sans.forEach((s, k) => {
          if (col === 'w') pvEl.appendChild(h('span.faint.num', `${mvn}.`))
          else if (k === 0) pvEl.appendChild(h('span.faint.num', `${mvn}…`))
          pvEl.appendChild(sanNode(s, col))
          pvEl.appendChild(document.createTextNode(' '))
          if (col === 'b') mvn++
          col = col === 'w' ? 'b' : 'w'
        })
        engBody.appendChild(row)
      })
      const d = ls[0] ? ls[0].depth : 0
      engBody.appendChild(h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, `Profundidad ${d}`))
      const arrows = ls.slice(0, 2).map((l, i) => ({ ...uciToMove(l.pv[0]), color: 'best', opacity: i === 0 ? 0.8 : 0.4, width: i === 0 ? 17 : 11 }))
      board.setArrows(arrows)
    }
    let pending = null
    let timer = null
    eng
      .search({
        fen,
        depth: 24,
        multipv: 3,
        onInfo: (ls) => {
          pending = ls.map((l) => ({ ...l }))
          if (!timer)
            timer = setTimeout(() => {
              timer = null
              draw(pending)
            }, 250)
        },
      })
      .then((res) => {
        if (timer) clearTimeout(timer)
        if (res && res.lines && res.lines.length) draw(res.lines)
      })
      .catch(() => {})
  }

  function playLineMove(uci) {
    const m = uciToMove(uci)
    onMove(m.from, m.to, m.promotion)
  }

  function onMove(from, to, promo) {
    const c = chessAt(ply)
    let m
    try {
      m = c.move({ from, to, promotion: promo })
    } catch (e) {
      m = null
    }
    if (!m) return render(false)
    const uci = m.from + m.to + (m.promotion || '')
    if (moves[ply] === uci) {
      ply++
    } else {
      moves = moves.slice(0, ply)
      moves.push(uci)
      ply++
    }
    moveSound(m, c.inCheck())
    render(true)
  }

  function go(k) {
    ply = Math.max(0, Math.min(moves.length, k))
    render(true)
  }

  function loadDialog() {
    const ta = h('textarea.input#load-text', { rows: 8, placeholder: 'Pega aquí un FEN o una partida en PGN' })
    const body = h('div.stack', ta, h('p.faint', 'Ejemplo de FEN: rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'))
    modal({
      title: 'Cargar posición o partida',
      body,
      actions: [
        { label: 'Cancelar' },
        {
          label: 'Cargar',
          primary: true,
          onClick: () => {
            const txt = ta.value.trim()
            if (!txt) return false
            if (/^([1-8pnbrqkPNBRQK]{1,8}\/){7}[1-8pnbrqkPNBRQK]{1,8}\s+[wb]/.test(txt)) {
              const c = safeChess(txt)
              if (!c) {
                toast('Ese FEN no es válido.')
                return false
              }
              startFen = c.fen()
              moves = []
              ply = 0
              render(false)
              return true
            }
            try {
              const c = new Chess()
              c.loadPgn(txt)
              const hdr = c.getHeaders ? c.getHeaders() : c.header()
              startFen = hdr && hdr.FEN ? hdr.FEN : START_FEN
              moves = c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ''))
              ply = moves.length
              pgnHeaders = hdr || {}
              render(false)
              return true
            } catch (e) {
              toast('No he podido leer ese PGN: ' + (e && e.message ? e.message.slice(0, 80) : ''))
              return false
            }
          },
        },
      ],
    })
  }
  let pgnHeaders = {}

  async function reviewIt() {
    if (!moves.length) {
      toast('Primero haz o carga algunas jugadas.')
      return
    }
    const c = new Chess(startFen)
    for (const u of moves) c.move(uciToMove(u))
    const white = pgnHeaders.White || 'Blancas'
    const black = pgnHeaders.Black || 'Negras'
    c.setHeader('White', white)
    c.setHeader('Black', black)
    const result = pgnHeaders.Result || (c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : c.isDraw() ? '1/2-1/2' : '*')
    c.setHeader('Result', result)
    await loadOpenings().catch(() => {})
    const op = openingOf(moves, startFen)
    const g = {
      id: uid('i'),
      date: Date.now(),
      kind: 'import',
      bot: null,
      userColor: 'w',
      white,
      black,
      result,
      reason: '',
      startFen,
      moves,
      tc: 'none',
      rated: false,
      opening: op ? { eco: op.eco, es: op.es } : null,
      analysis: null,
      acc: null,
      pgn: c.pgn(),
    }
    // ask which side was the user's (for the personal stats)
    const pick = h('div.stack', h('p.muted', '¿Con qué color jugabas tú? (para las estadísticas y los errores a repasar)'))
    modal({
      title: 'Revisar partida',
      body: pick,
      actions: [
        { label: 'No es mía', onClick: () => go2('none') },
        { label: 'Negras', onClick: () => go2('b') },
        { label: 'Blancas', primary: true, onClick: () => go2('w') },
      ],
    })
    async function go2(color) {
      if (color !== 'none') {
        g.userColor = color
        g.kind = 'external'
      }
      await store.saveGame(g)
      app.navigate('review', { id: g.id })
    }
  }

  function playFromHere() {
    const c = chessAt(ply)
    if (c.isGameOver()) {
      toast('La partida ya ha terminado en esta posición.')
      return
    }
    const bot = recommendedBot()
    const s = new GameSession({ bot, userColor: c.turn(), tc: null, training: true, startFen: c.fen() })
    app.session = s
    toast(`Juegas contra ${bot.name} (${bot.elo}) desde esta posición.`)
    app.navigate('play', {})
  }

  const onKey = (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return
    if (e.key === 'ArrowLeft') go(ply - 1)
    else if (e.key === 'ArrowRight') go(ply + 1)
  }
  document.addEventListener('keydown', onKey)
  render(false)
  return {
    unmount() {
      destroyed = true
      searchToken++
      engines
        .analysis()
        .then((e) => e.cancelAll())
        .catch(() => {})
      document.removeEventListener('keydown', onKey)
    },
  }
}
