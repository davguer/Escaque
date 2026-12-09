// Game review: engine analysis, chess.com-style move classification,
// accuracy, advantage graph, key moments and a coach for every move.
import { h, clear, fmtDate } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { engines } from '../core/engine.js'
import { Board } from '../ui/board.js'
import { analyzeGame, compactAnalysis, expandAnalysis, DEPTHS, analyzeMoveQuick } from '../logic/analyze.js'
import { explainPly, summarizeGame } from '../logic/explain.js'
import { CLASSES, CLASS_ORDER, winPct, fmtScore } from '../logic/classify.js'
import { loadOpenings, bookSet, openingOf } from '../core/openings.js'
import { Chess, uciToMove, playLine, pvToSan, START_FEN } from '../core/chess.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { CLS_GLYPH } from '../ui/icons.js'
import { toWhite } from '../core/uci.js'
import { saveFile, saveNotice, caps } from '../core/caps.js'
import {
  botAvatar,
  userAvatar,
  coachAvatar,
  classIcon,
  sanNode,
  coachText,
  EvalBar,
  evalGraph,
  moveList,
  scrollToCurrent,
  capturedNode,
  iconBtn,
  btn,
  tabs,
  toast,
  progressBar,
  seg,
  sanText,
} from '../ui/components.js'
import { askCoachAboutMove, aiEnabled, openCoachChat, moveContext } from './coach.js'
import { SELF_REASONS, SELF_TIPS } from '../logic/selfreview.js'

const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder']

export function mount(root, params = {}) {
  const view = h('div.view')
  root.appendChild(view)
  let destroyed = false
  let state = { game: null, analysis: null, ply: -1, tab: 'report', line: null, retry: null }

  view.appendChild(h('div.empty', h('span.spinner'), ' Cargando partida…'))
  ;(async () => {
    const game = params.game || (params.id ? await store.getGame(params.id) : null)
    if (destroyed) return
    clear(view)
    if (!game) {
      view.appendChild(
        h(
          'div.empty',
          h('h2', 'No encuentro esa partida'),
          h('p', 'Puede que se haya borrado. Abre otra desde tu perfil.'),
          btn('Ir a mis partidas', () => app.navigate('profile', { tab: 'games' }), { primary: true }),
        ),
      )
      return
    }
    state.game = game
    await loadOpenings().catch(() => {})
    if (game.analysis) state.analysis = expandAnalysis(game.analysis, game.startFen, game.moves)
    build()
  })()

  let board, evalBar, sideTop, sideBody, sideCoach, ctrlRow, plates
  const keyHandler = (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return
    if (e.key === 'ArrowLeft') go(state.ply - 1)
    else if (e.key === 'ArrowRight') go(state.ply + 1)
    else if (e.key === 'Home') go(-1)
    else if (e.key === 'End') go(state.game.moves.length - 1)
  }
  document.addEventListener('keydown', keyHandler)

  function userColor() {
    return state.game.userColor || 'w'
  }

  function build() {
    const g = state.game
    const head = h(
      'div.view-head',
      h(
        'div',
        h('h1', 'Revisión de partida'),
        h('p', `${g.white} contra ${g.black} · ${g.result} ${g.reason ? '(' + g.reason + ')' : ''} · ${fmtDate(g.date)}${g.opening ? ' · ' + g.opening.es : ''}`),
      ),
      h(
        'div.btn-row',
        btn('Copiar PGN', copyPgn, { icon: 'copy' }),
        caps.ready && !caps.downloads ? null : btn('Descargar', downloadPgn, { icon: 'download' }),
        g.kind === 'bot' ? btn('Revancha', () => app.navigate('play', { setup: true, botId: g.bot && g.bot.id }), { icon: 'retry' }) : null,
      ),
    )
    view.appendChild(head)
    const stage = h('div.stage.with-plates.with-eval')
    view.appendChild(stage)
    const boardCol = h('div.board-col')
    evalBar = new EvalBar()
    boardCol.appendChild(evalBar.el)
    const stack = h('div.board-stack')
    boardCol.appendChild(stack)
    stage.appendChild(boardCol)
    const top = h('div.plate')
    const bottom = h('div.plate')
    const boardEl = h('div')
    stack.append(top, boardEl, bottom)
    plates = { top, bottom }
    board = new Board(boardEl, {
      orientation: userColor(),
      coords: store.profile.settings.coords,
      animation: store.profile.settings.animation,
      showDests: true,
      onMove: (from, to, promo) => onBoardMove(from, to, promo),
    })
    const side = h('div.side')
    stage.appendChild(side)
    const panel = h('div.panel.panel-grow')
    side.appendChild(panel)
    sideTop = h('div')
    sideCoach = h('div.review-coach')
    sideBody = h('div.panel-body', { style: { flex: '1 1 auto' } })
    ctrlRow = h('div.nav-row')
    panel.append(sideTop, sideCoach, sideBody, ctrlRow)
    renderTabs()
    if (!state.analysis) runAnalysis()
    else go(state.ply)
  }

  function renderTabs() {
    clear(sideTop)
    sideTop.appendChild(
      tabs(
        [
          ['report', 'Informe'],
          ['moves', 'Jugada a jugada'],
        ],
        state.tab,
        (k) => {
          state.tab = k
          if (k === 'moves' && state.ply < 0) {
            go(firstInteresting())
            return
          }
          renderSide()
        },
      ),
    )
  }

  function firstInteresting() {
    const a = state.analysis
    if (!a) return 0
    const i = a.plies.findIndex((p) => p.color === userColor() && BAD.includes(p.cls))
    return i >= 0 ? i : 0
  }

  // ---------------------------------------------------------------- analysis
  async function runAnalysis() {
    const g = state.game
    const depthKey = store.profile.settings.analysisDepth || 'normal'
    clear(sideBody)
    const bar = progressBar(0)
    const msg = h('p.muted', 'Preparando el motor…')
    const box = h(
      'div.stack',
      h('div.coach', coachAvatar(), h('div.coach-say', h('h4', 'Analizando tu partida'), h('p', 'Stockfish revisa cada posición y después repaso con más profundidad las jugadas dudosas, para no marcar errores que no lo son.'))),
      bar,
      msg,
      h('div.row', h('span.faint', 'Profundidad:'), seg([['rapido', 'Rápida'], ['normal', 'Normal'], ['profundo', 'Profunda']], depthKey, (v) => {
        store.mutate((p) => (p.settings.analysisDepth = v))
        toast('Se aplicará en el próximo análisis.')
      })),
    )
    sideBody.appendChild(box)
    if (isOwnGame() && !g.selfReview && g.moves.length >= 8) box.appendChild(selfReviewCard('wait'))
    renderBoardOnly()
    try {
      const eng = await engines.analysis()
      if (destroyed) return
      msg.textContent = 'Analizando…'
      if (eng.flavor && eng.flavor !== 'wasm') box.appendChild(h('p.faint', 'Tu navegador no permite WebAssembly, así que uso la versión JavaScript del motor: el análisis será más lento.'))
      const t0 = Date.now()
      const a = await analyzeGame(
        eng,
        { startFen: g.startFen || START_FEN, moves: g.moves },
        {
          // the JavaScript build of the engine is several times slower: search a bit less deep
          depth: (DEPTHS[depthKey] || DEPTHS.normal) - (eng.flavor && eng.flavor !== 'wasm' ? 3 : 0),
          book: bookSet(),
          onProgress: (k, n) => {
            if (destroyed) return
            bar.set((k / n) * 100)
            const el = (Date.now() - t0) / 1000
            const left = k > 3 ? Math.max(1, Math.round((el / k) * (n - k))) : null
            msg.textContent = `Posición ${Math.min(k, n)} de ${n}.${left ? ` Quedan unos ${left} s.` : ''}`
          },
        },
      )
      if (destroyed) return
      state.analysis = a
      await persistAnalysis(a)
      playSound('notify')
      state.tab = 'report'
      renderTabs()
      go(-1)
    } catch (e) {
      if (destroyed) return
      console.error(e)
      clear(sideBody).appendChild(
        h('div.empty', h('p', 'No he podido analizar la partida: ' + (e && e.message)), btn('Reintentar', () => runAnalysis(), { primary: true })),
      )
    }
  }

  async function persistAnalysis(a) {
    const g = state.game
    g.analysis = compactAnalysis(a)
    g.acc = a.accuracy
    const me = g.userColor
    const firstReview = !g.reviewed
    g.reviewed = true
    // learning data: tags from the user's bad moves and mistakes to retry
    if (firstReview && g.kind !== 'import' && me) {
      const tags = {}
      const mistakes = []
      for (const p of a.plies) {
        if (p.color !== me) continue
        store.profile.stats.cls[p.cls] = (store.profile.stats.cls[p.cls] || 0) + 1
        if (!BAD.includes(p.cls) || p.cls === 'inaccuracy') continue
        const ex = explainPly(p, {})
        for (const t of ex.tags) tags[t] = (tags[t] || 0) + 1
        if (p.best && p.loss >= 0.1) {
          mistakes.push({ id: g.id + ':' + p.ply, fen: p.fenBefore, best: p.best, played: p.uci, san: p.san, cls: p.cls, gameId: g.id, ply: p.ply, box: 0, due: Date.now(), tags: ex.tags })
        }
      }
      store.mutate((pr) => {
        for (const t in tags) pr.stats.tags[t] = (pr.stats.tags[t] || 0) + tags[t]
        pr.stats.analyzed = (pr.stats.analyzed || 0) + 1
        if (a.accuracy && a.accuracy[me] != null) pr.stats.accHist = [...(pr.stats.accHist || []), [Date.now(), Math.round(a.accuracy[me])]].slice(-60)
        const known = new Set(pr.mistakes.map((m) => m.id))
        pr.mistakes = [...mistakes.filter((m) => !known.has(m.id)), ...pr.mistakes].slice(0, 150)
      })
      store.activity('review')
    }
    await store.saveGame(g)
  }

  // ---------------------------------------------------------------- navigation
  function fenAt(ply) {
    const a = state.analysis
    if (a && ply >= 0 && a.plies[ply]) return a.plies[ply].fenAfter
    const c = new Chess(state.game.startFen || START_FEN)
    for (let i = 0; i <= ply; i++) c.move(uciToMove(state.game.moves[i]))
    return c.fen()
  }

  function go(ply) {
    const n = state.game.moves.length
    ply = Math.max(-1, Math.min(n - 1, ply))
    const prev = state.ply
    state.ply = ply
    state.line = null
    state.retry = null
    renderBoard(ply > prev && ply === prev + 1)
    if (ply === prev + 1 && state.analysis && state.analysis.plies[ply]) {
      const p = state.analysis.plies[ply]
      const c = new Chess(p.fenAfter)
      moveSound({ captured: p.captured, flags: p.san.includes('O-O') ? 'k' : '', promotion: p.san.includes('=') }, c.inCheck())
    }
    if (state.tab === 'report' && ply >= 0 && state.analysis) state.tab = 'moves'
    renderTabsSelection()
    renderSide()
  }

  function renderTabsSelection() {
    const t = sideTop.querySelector('.tabs')
    if (!t) return
    for (const b of t.children) b.setAttribute('aria-selected', String(b.dataset.k === state.tab))
  }

  function renderPlates(fen) {
    const g = state.game
    const me = g.userColor || 'w'
    const orient = board.orientation
    const topColor = orient === 'w' ? 'b' : 'w'
    const mk = (color) => {
      const isUser = color === me && g.kind !== 'import'
      const name = color === 'w' ? g.white : g.black
      const av = isUser ? userAvatar() : g.bot ? botAvatar(g.bot) : userAvatar()
      const acc = state.analysis && state.analysis.accuracy ? state.analysis.accuracy[color] : null
      return [av, h('div.plate-info', h('span.plate-name', name, g.bot && !isUser && g.bot.elo ? h('span.faint.num', ` (${g.bot.elo})`) : ''), h('div.plate-sub', capturedNode(fen, color))), acc != null ? h('span.chip.num', `${Math.round(acc)} %`) : null]
    }
    clear(plates.top).append(...mk(topColor).filter(Boolean))
    clear(plates.bottom).append(...mk(topColor === 'w' ? 'b' : 'w').filter(Boolean))
  }

  function renderBoardOnly() {
    const fen = fenAt(state.ply)
    board.setPosition(fen, { animate: false })
    board.disableMoves()
    renderPlates(fen)
    evalBar.set(null, board.orientation)
  }

  function renderBoard(animate = false) {
    const a = state.analysis
    const ply = state.ply
    const fen = state.line ? state.line.fens[state.line.idx] : fenAt(ply)
    const lastUci = state.line ? state.line.ucis[state.line.idx - 1] || null : ply >= 0 ? state.game.moves[ply] : null
    const last = lastUci ? uciToMove(lastUci) : null
    board.setPosition(fen, { lastMove: last ? [last.from, last.to] : null, animate })
    renderPlates(fen)
    const arrows = []
    const badges = []
    if (a && ply >= 0 && !state.line) {
      const p = a.plies[ply]
      if (p) {
        badges.push({ sq: p.to, kind: p.cls, html: CLS_GLYPH[p.cls], title: CLASSES[p.cls].label })
        if (p.best && p.best !== p.uci && !['book', 'forced'].includes(p.cls) && p.loss > 0.02) {
          const b = uciToMove(p.best)
          // the best move is drawn from the position before the move
          arrows.push({ from: b.from, to: b.to, color: 'best', opacity: 0.75 })
        }
        evalBar.set(p.scoreAfterWhite, board.orientation)
      }
    } else if (a && ply < 0) {
      evalBar.set(a.initialWhite, board.orientation)
    }
    board.setArrows(arrows)
    board.setBadges(badges)
    if (state.retry) board.enableMoves(fen, state.retry.color)
    else board.disableMoves()
    renderControls()
  }

  function renderControls() {
    clear(ctrlRow)
    ctrlRow.append(
      iconBtn('first', 'Inicio', () => go(-1)),
      iconBtn('prev', 'Anterior (←)', () => go(state.ply - 1)),
      iconBtn('next', 'Siguiente (→)', () => go(state.ply + 1)),
      iconBtn('last', 'Final', () => go(state.game.moves.length - 1)),
      iconBtn('flip', 'Girar tablero', () => {
        board.flip()
        renderBoard(false)
      }),
    )
  }

  // ---------------------------------------------------------------- side panel
  function renderSide() {
    clear(sideBody)
    clear(sideCoach)
    if (!state.analysis) return
    if (state.tab === 'report') renderReport()
    else renderMoves()
  }

  function graphNode() {
    const a = state.analysis
    const vals = [winPct(a.initialWhite), ...a.plies.map((p) => winPct(p.scoreAfterWhite))]
    const marks = a.plies.filter((p) => ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(p.cls)).map((p) => ({ i: p.ply + 1, cls: p.cls }))
    return evalGraph(vals, { current: state.ply + 1, marks, onPick: (i) => go(i - 1) })
  }

  function renderReport() {
    const a = state.analysis
    const g = state.game
    const me = g.kind === 'import' ? 'w' : g.userColor
    const wrap = h('div.stack')
    sideBody.appendChild(wrap)
    if (isOwnGame()) {
      if (g.selfReview && g.selfReview.ply != null) wrap.appendChild(selfVerdictCard())
      else if (!(g.selfReview && g.selfReview.skipped)) wrap.appendChild(selfReviewCard('report'))
    }
    wrap.appendChild(h('div.coach', coachAvatar(), h('div.coach-say', h('h4', 'Resumen del coach'), h('p', summarizeGame(a, me)))))
    wrap.appendChild(graphNode())
    const acc = a.accuracy || {}
    wrap.appendChild(
      h(
        'div.acc-box',
        h('div.acc.white', h('div.k', g.white), h('div.v.num', acc.w != null ? Math.round(acc.w) + ' %' : '–'), h('div.k', 'precisión')),
        h('div.acc.black', h('div.k', g.black), h('div.v.num', acc.b != null ? Math.round(acc.b) + ' %' : '–'), h('div.k', 'precisión')),
      ),
    )
    // classification table
    const tbl = h('div.cls-table')
    for (const k of CLASS_ORDER) {
      const cw = a.counts.w[k]
      const cb = a.counts.b[k]
      if (k === 'forced' && !cw && !cb) continue
      tbl.append(h('span', CLASSES[k].label), h('span.n' + (cw ? '' : '.zero'), String(cw)), classIcon(k), h('span.n' + (cb ? '' : '.zero'), String(cb)))
    }
    wrap.appendChild(h('div.card', h('div.spread', { style: { marginBottom: '6px' } }, h('strong', 'Clasificación'), h('span.faint', 'Blancas · Negras')), tbl))
    // phases
    const ph = a.phases
    const names = { opening: 'Apertura', middlegame: 'Medio juego', endgame: 'Final' }
    const phRows = h('div.cls-table', { style: { gridTemplateColumns: '1fr auto auto' } })
    for (const k of ['opening', 'middlegame', 'endgame']) {
      const w = ph.w[k]
      const b = ph.b[k]
      if (w == null && b == null) continue
      phRows.append(h('span', names[k]), h('span.n', w != null ? Math.round(w) + ' %' : '–'), h('span.n', b != null ? Math.round(b) + ' %' : '–'))
    }
    wrap.appendChild(h('div.card', h('strong', 'Precisión por fases'), phRows))
    // key moments
    const km = a.plies.filter((p) => a.keyMoments.includes(p.ply))
    if (km.length) {
      const list = h('div.stack', { style: { gap: '4px' } })
      for (const p of km) {
        list.appendChild(
          h(
            'button.km',
            { type: 'button', on: { click: () => go(p.ply) } },
            classIcon(p.cls),
            h('span.num.faint', `${Math.floor(p.ply / 2) + 1}${p.color === 'w' ? '.' : '…'}`),
            h('span', sanNode(p.san, p.color)),
            h('span.faint', CLASSES[p.cls].label + (p.color === me ? ' (tuya)' : '')),
          ),
        )
      }
      wrap.appendChild(h('div.card', h('strong', 'Momentos clave'), list))
    }
    wrap.appendChild(
      h(
        'div.btn-row',
        btn('Empezar revisión', () => {
          state.tab = 'moves'
          go(firstInteresting())
        }, { primary: true, icon: 'play' }),
        aiEnabled() ? btn('Pedir análisis al coach', () => askSummary(), { icon: 'sparkle' }) : null,
      ),
    )
    wrap.appendChild(h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, `Análisis de Stockfish 17.1 a profundidad ${a.depth} (+4 en las jugadas dudosas). Clasificación por puntos esperados con los umbrales publicados por chess.com; precisión con la fórmula pública de lichess.`))
  }

  // ---- self-review (analyse first yourself, then compare with the engine) ----
  function isOwnGame() {
    const g = state.game
    return g.kind !== 'import' && !!g.userColor
  }

  function sansOfGame() {
    const g = state.game
    if (state.analysis) return state.analysis.plies.map((p) => ({ san: p.san, color: p.color }))
    const c = new Chess(g.startFen || START_FEN)
    const out = []
    for (const u of g.moves) {
      const m = c.move(uciToMove(u))
      if (!m) break
      out.push({ san: m.san, color: m.color })
    }
    return out
  }

  function plyLabel(ply, raw = false) {
    const all = sansOfGame()
    const m = all[ply]
    if (!m) return '?'
    return `${Math.floor(ply / 2) + 1}${m.color === 'w' ? '.' : '...'} ${raw ? m.san : sanText(m.san)}`
  }

  function selfReviewCard(mode) {
    const g = state.game
    const me = g.userColor
    const sel = { ply: g.selfReview ? g.selfReview.ply : null, reason: g.selfReview ? g.selfReview.reason : null }
    const card = h('div.card.self-review.stack')
    card.appendChild(h('strong', mode === 'wait' ? 'Mientras analizo: tu autoanálisis' : 'Antes de mirar las jugadas: tu autoanálisis'))
    card.appendChild(
      h(
        'p.muted',
        'Como aconsejaban Botvinnik y Dvoretsky, piensa tú antes que el motor. ¿En qué jugada crees que se torció la partida? Pulsa sobre ella.',
      ),
    )
    const chips = h('div.self-moves')
    const reasonsBox = h('div.stack', { hidden: sel.ply == null || sel.ply < 0 })
    const actRow = h('div.btn-row')
    const save = () => {
      g.selfReview = { ply: sel.ply, reason: sel.reason, ts: Date.now() }
      if (mode === 'report') store.saveGame(g)
      renderAct()
    }
    const press = (el) => {
      for (const x of chips.children) x.setAttribute('aria-pressed', String(x === el))
    }
    sansOfGame().forEach((m, i) => {
      if (m.color !== me) return
      const b = h(
        'button.self-move',
        {
          type: 'button',
          'aria-pressed': String(sel.ply === i),
          on: {
            click: () => {
              sel.ply = i
              press(b)
              reasonsBox.hidden = false
              const fen = fenAt(i)
              const mv = uciToMove(g.moves[i])
              board.setPosition(fen, { lastMove: [mv.from, mv.to], animate: false })
              save()
            },
          },
        },
        h('span.num.faint', `${Math.floor(i / 2) + 1}${m.color === 'w' ? '.' : '…'}`),
        sanNode(m.san, m.color),
      )
      chips.appendChild(b)
    })
    const none = h(
      'button.self-move.self-none',
      {
        type: 'button',
        'aria-pressed': String(sel.ply === -1),
        on: {
          click: () => {
            sel.ply = -1
            sel.reason = null
            press(none)
            reasonsBox.hidden = true
            save()
          },
        },
      },
      'No cometí ningún error claro',
    )
    chips.appendChild(none)
    card.appendChild(chips)
    const rs = h('div.self-reasons')
    for (const [k, label] of Object.entries(SELF_REASONS)) {
      const b = h(
        'button.self-move',
        {
          type: 'button',
          'aria-pressed': String(sel.reason === k),
          on: {
            click: () => {
              sel.reason = k
              for (const x of rs.children) x.setAttribute('aria-pressed', String(x === b))
              save()
            },
          },
        },
        label,
      )
      rs.appendChild(b)
    }
    reasonsBox.append(h('span.faint', '¿Qué crees que pasó en esa jugada?'), rs)
    card.append(reasonsBox, actRow)
    function renderAct() {
      clear(actRow)
      if (mode === 'wait') {
        if (sel.ply != null) actRow.appendChild(h('span.faint.small', 'Anotado. Lo compararé con el motor en cuanto termine el análisis.'))
        return
      }
      actRow.append(
        btn('Comparar con el motor', () => renderSide(), { primary: true, icon: 'analysis', cls: 'btn-sm', disabled: sel.ply == null }),
        btn('Saltar', () => {
          g.selfReview = { skipped: true, ply: null }
          store.saveGame(g)
          renderSide()
        }, { cls: 'btn-sm btn-ghost' }),
      )
    }
    renderAct()
    return card
  }

  function selfVerdictCard() {
    const a = state.analysis
    const g = state.game
    const me = g.userColor
    const sr = g.selfReview
    const mine = a.plies.filter((p) => p.color === me)
    let worst = null
    for (const p of mine) if ((p.loss || 0) >= 0.1 && (!worst || p.loss > worst.loss)) worst = p
    const picked = sr.ply >= 0 ? a.plies[sr.ply] : null
    let hit = false
    let text
    if (sr.ply < 0) {
      hit = !worst
      text = worst
        ? `Creías que no hubo errores claros, pero el motor ve uno importante: ${plyLabel(worst.ply)} (${CLASSES[worst.cls].label.toLowerCase()}). Merece la pena entender por qué no lo viste.`
        : 'Coincides con el motor: no cometiste ningún error serio. ¡Bien jugado!'
    } else if (!worst) {
      text = `Señalaste ${plyLabel(sr.ply)}, pero el motor no ve errores serios en tu partida: tu peor jugada costó poco. Eres exigente contigo, y eso está bien.`
    } else if (picked && picked.ply === worst.ply) {
      hit = true
      text = `¡Bien visto! Señalaste justo tu mayor error: ${plyLabel(worst.ply)}. Saber detectar tus propios errores es la base para corregirlos.`
    } else if (picked && (picked.loss || 0) >= 0.1) {
      text = `Señalaste ${plyLabel(sr.ply)}, que también fue un error (${CLASSES[picked.cls].label.toLowerCase()}), pero el mayor fue ${plyLabel(worst.ply)}.`
    } else {
      text = `Señalaste ${plyLabel(sr.ply)}, pero el motor la considera ${picked ? '«' + CLASSES[picked.cls].label.toLowerCase() + '»' : 'correcta'}. El momento decisivo fue ${plyLabel(worst.ply)}: compara lo que pensabas en cada una.`
    }
    if (!sr.scored) {
      sr.scored = true
      store.mutate((p) => {
        p.stats.selfReview = p.stats.selfReview || { n: 0, hit: 0 }
        p.stats.selfReview.n++
        if (hit) p.stats.selfReview.hit++
        p.stats.selfReasons = p.stats.selfReasons || {}
        if (sr.reason) p.stats.selfReasons[sr.reason] = (p.stats.selfReasons[sr.reason] || 0) + 1
      })
      store.saveGame(g)
    }
    const card = h('div.card.self-verdict.stack', h('strong', 'Tu autoanálisis frente al motor'), h('p', text))
    if (sr.reason) card.appendChild(h('p.muted', h('strong', 'Tu diagnóstico: '), SELF_REASONS[sr.reason] + '. ', SELF_TIPS[sr.reason]))
    const row = h('div.btn-row')
    if (worst) row.appendChild(btn('Ver el error', () => go(worst.ply), { icon: 'eye', cls: 'btn-sm' }))
    if (picked && (!worst || picked.ply !== worst.ply)) row.appendChild(btn('Ver la que señalaste', () => go(picked.ply), { cls: 'btn-sm' }))
    const st = store.profile.stats.selfReview
    if (st && st.n >= 3) row.appendChild(h('span.faint.small', `Aciertas tu mayor error en ${st.hit} de ${st.n} partidas.`))
    card.appendChild(row)
    return card
  }

  function askSummary() {
    const a = state.analysis
    const g = state.game
    const me = g.userColor
    const bad = a.plies
      .filter((p) => p.color === me && BAD.includes(p.cls))
      .map((p) => {
        const best = p.best ? pvToSan(p.fenBefore, [p.best], 1)[0] : '?'
        return `${Math.floor(p.ply / 2) + 1}${p.color === 'w' ? '.' : '...'} ${p.san} (${CLASSES[p.cls].label}; mejor era ${best}; FEN antes: ${p.fenBefore})`
      })
    const ctx = [
      `Partida del alumno con ${me === 'w' ? 'blancas' : 'negras'} contra ${g.bot ? g.bot.name + ' (bot de ' + g.bot.elo + ')' : 'un rival'}. Resultado ${g.result} (${g.reason}). Apertura: ${g.opening ? g.opening.es : 'desconocida'}.`,
      `Precisión del alumno: ${a.accuracy[me] != null ? Math.round(a.accuracy[me]) + ' %' : '–'}.`,
      `Jugadas problemáticas del alumno: ${bad.length ? bad.join(' | ') : 'ninguna importante'}.`,
      g.selfReview && g.selfReview.ply != null
        ? `Autoanálisis del alumno antes de ver el motor: ${g.selfReview.ply >= 0 ? 'cree que la partida se torció en ' + plyLabel(g.selfReview.ply, true) : 'cree que no cometió errores claros'}${g.selfReview.reason ? '; motivo que señala: ' + SELF_REASONS[g.selfReview.reason] : ''}. Coméntale si su diagnóstico coincide con el del motor.`
        : '',
      `PGN: ${g.pgn || ''}`,
    ].join('\n')
    openCoachChat('Analiza mi partida como lo haría mi profesor: qué hice bien, cuál fue el momento decisivo, qué patrón de error se repite y qué debería entrenar esta semana. Comprueba con el motor lo que afirmes.', ctx)
  }

  function renderMoves() {
    const a = state.analysis
    const ply = state.ply
    const wrap = h('div.stack')
    sideCoach.appendChild(wrap)
    const listWrap = h('div.stack')
    sideBody.appendChild(listWrap)
    // coach card for the current move
    if (ply >= 0) {
      const p = a.plies[ply]
      const opening = openingOf(state.game.moves.slice(0, ply + 1), state.game.startFen)
      const ex = explainPly(p, { opening: opening ? opening.es : null })
      const say = h('div.coach-say', h('h4', classIcon(p.cls), coachText(ex.title)), h('p', coachText(ex.text)))
      if (ex.tip && p.color === state.game.userColor) say.appendChild(h('p.coach-tip', ex.tip))
      const acts = h('div.btn-row', { style: { marginTop: '8px' } })
      const isUserMove = p.color === state.game.userColor || state.game.kind === 'import'
      if (BAD.includes(p.cls) && isUserMove) acts.appendChild(btn('Reintentar', () => startRetry(p), { icon: 'retry', cls: 'btn-sm' }))
      if (p.best && p.best !== p.uci) acts.appendChild(btn('Ver mejor línea', () => showLine(p.fenBefore, p.bestPv.length ? p.bestPv : [p.best], ply), { icon: 'eye', cls: 'btn-sm' }))
      if (p.replyPv && p.replyPv.length && BAD.includes(p.cls)) acts.appendChild(btn('¿Qué amenaza?', () => showLine(p.fenAfter, p.replyPv, ply, true), { icon: 'threat', cls: 'btn-sm' }))
      const next = a.plies.find((q) => q.ply > ply && (q.color === state.game.userColor || state.game.kind === 'import') && BAD.includes(q.cls))
      if (next) acts.appendChild(btn('Siguiente error', () => go(next.ply), { icon: 'next', cls: 'btn-sm' }))
      if (aiEnabled()) acts.appendChild(btn('Explícamelo', () => askCoachAboutMove({ ply: p, ex, game: state.game }), { icon: 'sparkle', cls: 'btn-sm' }))
      say.appendChild(acts)
      wrap.appendChild(h('div.coach', coachAvatar(), say))
      if (state.line) wrap.appendChild(lineViewer())
      if (state.retry) wrap.appendChild(h('div.card.retry-card', h('strong', 'Reintentar: '), h('span', state.retry.msg || 'Busca una jugada mejor en el tablero.')))
    } else {
      wrap.appendChild(h('div.coach', coachAvatar(), h('div.coach-say', h('h4', 'Posición inicial'), h('p', 'Avanza con las flechas o elige una jugada de la lista. Las jugadas con icono son las que merecen tu atención.'))))
    }
    listWrap.appendChild(graphNode())
    const plies = a.plies.map((p) => ({ san: p.san, color: p.color, cls: p.cls }))
    const ml = moveList(plies, ply, (i) => go(i), { showClasses: true, startColor: (state.game.startFen || START_FEN).split(' ')[1] })
    listWrap.appendChild(ml)
    setTimeout(() => scrollToCurrent(sideBody), 0)
  }

  // ---- best line / threat viewer -------------------------------------------
  function showLine(fen, pv, ply, isThreat = false) {
    const moves = playLine(fen, pv, 12)
    if (!moves.length) return
    state.line = { fens: [fen, ...moves.map((m) => m.fenAfter)], ucis: moves.map((m) => m.from + m.to + (m.promotion || '')), sans: moves.map((m) => m.san), colors: moves.map((m) => m.color), idx: 1, title: isThreat ? 'Lo que amenazaba el rival' : 'Mejor línea' }
    renderBoard(true)
    renderSide()
  }

  function lineViewer() {
    const L = state.line
    const row = h('div.line-moves')
    L.sans.forEach((s, i) => {
      row.appendChild(
        h(
          'button.mv' + (L.idx === i + 1 ? '.cur' : ''),
          {
            type: 'button',
            on: {
              click: () => {
                L.idx = i + 1
                renderBoard(true)
                renderSide()
              },
            },
          },
          sanNode(s, L.colors[i]),
        ),
      )
    })
    return h(
      'div.card.line-card',
      h('div.spread', h('strong', L.title), h('div.btn-row',
        iconBtn('prev', 'Anterior', () => {
          L.idx = Math.max(0, L.idx - 1)
          renderBoard(true)
          renderSide()
        }),
        iconBtn('next', 'Siguiente', () => {
          L.idx = Math.min(L.fens.length - 1, L.idx + 1)
          renderBoard(true)
          renderSide()
        }),
        iconBtn('close', 'Cerrar línea', () => {
          state.line = null
          renderBoard(false)
          renderSide()
        }),
      )),
      row,
    )
  }

  // ---- retry a mistake --------------------------------------------------------
  function startRetry(p) {
    state.line = null
    state.retry = { ply: p.ply, fen: p.fenBefore, color: p.color, msg: 'Busca una jugada mejor en el tablero.', tries: 0 }
    board.setPosition(p.fenBefore, { animate: false })
    board.setArrows([])
    board.setBadges([])
    board.enableMoves(p.fenBefore, p.color)
    renderSide()
  }

  async function onBoardMove(from, to, promo) {
    const r = state.retry
    if (!r) return
    const c = new Chess(r.fen)
    let m
    try {
      m = c.move({ from, to, promotion: promo })
    } catch (e) {
      m = null
    }
    if (!m) return
    moveSound(m, c.inCheck())
    board.setPosition(c.fen(), { lastMove: [from, to] })
    board.disableMoves()
    r.msg = 'Comprobando…'
    renderSide()
    const eng = await engines.analysis()
    const uci = from + to + (m.promotion || '')
    const q = await analyzeMoveQuick(eng, { fenBefore: r.fen, uci, depth: 14 })
    if (!state.retry) return
    r.tries++
    const good = q && (q.loss <= 0.02 || q.cls === 'best' || q.cls === 'great' || q.cls === 'brilliant')
    if (good) {
      playSound('correct')
      board.setBadges([{ sq: to, kind: q.cls, html: CLS_GLYPH[q.cls] }])
      r.msg = `¡Bien! ${m.san} es ${CLASSES[q.cls].label.toLowerCase()}.`
      // remember the success for "learn from your mistakes"
      store.mutate((pr) => {
        const mk = pr.mistakes.find((x) => x.id === state.game.id + ':' + r.ply)
        if (mk) {
          mk.box = Math.min(5, (mk.box || 0) + 1)
          mk.due = Date.now() + [1, 3, 7, 14, 30, 60][mk.box] * 86400000
        }
      })
    } else {
      playSound('wrong')
      board.setBadges(q ? [{ sq: to, kind: q.cls, html: CLS_GLYPH[q.cls] }] : [])
      r.msg = `${m.san} tampoco es la mejor (${q ? CLASSES[q.cls].label.toLowerCase() : '?'}). ${r.tries >= 2 ? 'Pista: revisa las capturas y los jaques.' : 'Prueba otra vez.'}`
      setTimeout(() => {
        if (!state.retry) return
        board.setPosition(r.fen, { animate: true })
        board.setBadges([])
        board.enableMoves(r.fen, r.color)
      }, 1100)
    }
    renderSide()
  }

  // ---- export -------------------------------------------------------------------
  function copyPgn() {
    const pgn = state.game.pgn || ''
    navigator.clipboard
      .writeText(pgn)
      .then(() => toast('PGN copiado'))
      .catch(() => toast('No se pudo copiar automáticamente'))
  }
  async function downloadPgn() {
    const r = await saveFile(`partida-${new Date(state.game.date).toISOString().slice(0, 10)}.txt`, state.game.pgn || '')
    saveNotice(r, toast, 'La descarga no está disponible aquí: usa «Copiar PGN».')
  }

  return {
    unmount() {
      destroyed = true
      document.removeEventListener('keydown', keyHandler)
    },
  }
}
