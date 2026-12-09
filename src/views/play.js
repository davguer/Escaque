// Play against bots: setup screen and game screen (with training mode).
import { h, clear, fmtClock } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { engines } from '../core/engine.js'
import { Board } from '../ui/board.js'
import { BOTS, botById, customBot, botLine, botFavourites } from '../logic/bots.js'
import { GameSession, TIME_CONTROLS, updateBotRating } from '../logic/session.js'
import { analyzeMoveQuick, evalPosition } from '../logic/analyze.js'
import { explainPly, moveFeatures } from '../logic/explain.js'
import { CLASSES, fmtScore } from '../logic/classify.js'
import { toWhite } from '../core/uci.js'
import { loadOpenings, bookSet, openingOf } from '../core/openings.js'
import { uciToMove, nullMoveFen, pvToSan, START_FEN, NAMES_ART } from '../core/chess.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { CLS_GLYPH } from '../ui/icons.js'
import {
  botAvatar,
  userAvatar,
  coachAvatar,
  classIcon,
  sanNode,
  coachText,
  EvalBar,
  moveList,
  scrollToCurrent,
  capturedNode,
  iconBtn,
  btn,
  seg,
  modal,
  confirmDialog,
  toast,
} from '../ui/components.js'
import { askCoachAboutMove, aiEnabled } from './coach.js'

const LEVELS = [
  ['Principiante', (b) => b.elo < 800],
  ['Intermedio', (b) => b.elo >= 800 && b.elo < 1400],
  ['Avanzado', (b) => b.elo >= 1400 && b.elo < 2100],
  ['Experto', (b) => b.elo >= 2100],
]

export function recommendedBot() {
  const r = store.profile.ratings.bot.r
  let best = BOTS[0]
  for (const b of BOTS) if (Math.abs(b.elo - (r + 50)) < Math.abs(best.elo - (r + 50))) best = b
  return best
}

export function mount(root, params = {}) {
  if (params.session) app.session = params.session
  if (app.session && !params.setup) return mountGame(root, app.session)
  return mountSetup(root, params)
}

// ---------------------------------------------------------------- setup ----
function mountSetup(root, params) {
  const prefs = store.profile.playPrefs || {}
  const state = {
    botId: params.botId || prefs.botId || recommendedBot().id,
    customElo: prefs.customElo || 1200,
    color: prefs.color || 'random',
    tc: prefs.tc || 'none',
    training: prefs.training ?? true,
  }
  const view = h('div.view')
  root.appendChild(view)
  const rec = recommendedBot()
  view.appendChild(
    h(
      'div.view-head',
      h('div', h('h1', 'Jugar'), h('p', `Elige rival. Tu Elo estimado contra los bots es ${store.profile.ratings.bot.r}${store.profile.ratings.bot.n < 5 ? ' (aún provisional)' : ''}; te recomiendo a ${rec.name} (${rec.elo}).`)),
    ),
  )
  if (app.session && !app.session.over) {
    const s = app.session
    view.appendChild(
      h(
        'div.card.spread',
        { style: { marginBottom: '16px' } },
        h('div.row', botAvatar(s.bot, 'sm'), h('div', h('strong', `Partida en curso contra ${s.bot.name}`), h('div.muted', `${s.moves.length} jugadas`))),
        h('div.btn-row', btn('Continuar', () => app.navigate('play', {}), { primary: true }), btn('Abandonarla', async () => {
          if (await confirmDialog('¿Abandonar la partida?', 'Contará como derrota.', 'Abandonar', { danger: true })) {
            s.resign()
            await finishAndSave(s)
            app.navigate('play', { setup: true })
          }
        })),
      ),
    )
  }
  const grid = h('div.setup-grid')
  view.appendChild(grid)
  // left: bots by level
  const botsCol = h('div.stack')
  grid.appendChild(botsCol)
  const cards = []
  for (const [label, pred] of LEVELS) {
    const list = BOTS.filter(pred)
    botsCol.appendChild(h('h3.level-title', label))
    const row = h('div.bot-grid')
    for (const b of list) {
      const c = h(
        'button.bot-card',
        { type: 'button', 'aria-pressed': String(state.botId === b.id), on: { click: () => select(b.id) }, dataset: { id: b.id } },
        botAvatar(b),
        h('div.bot-meta', h('div.bot-name', b.name, b.id === rec.id ? h('span.chip.pill-ok', 'Para ti') : null), h('div.bot-elo.num', b.elo + ' Elo'), h('div.bot-bio', b.bio)),
      )
      cards.push(c)
      row.appendChild(c)
    }
    botsCol.appendChild(row)
  }
  // custom
  const customCard = h(
    'div.card.custom-bot',
    h('div.spread', h('strong', 'Elo a medida'), h('span.num.custom-val', String(state.customElo))),
    h('input#custom-elo', { type: 'range', min: 250, max: 3190, step: 10, value: state.customElo, 'aria-label': 'Elo del bot', on: { input: (e) => {
      state.customElo = parseInt(e.target.value, 10)
      customCard.querySelector('.custom-val').textContent = state.customElo
      select('custom')
    } } }),
    h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, 'De 250 a 3190. Por encima de 1500 juega el limitador oficial de Stockfish.'),
  )
  botsCol.appendChild(customCard)

  // right: options panel
  const side = h('div.panel.setup-side')
  grid.appendChild(side)
  const body = h('div.panel-body.stack')
  side.appendChild(body)
  const chosen = h('div.chosen')
  body.appendChild(chosen)
  body.appendChild(h('div.field', h('span.label', 'Juegas con'), seg([['w', 'Blancas'], ['random', 'Al azar'], ['b', 'Negras']], state.color, (v) => (state.color = v))))
  body.appendChild(
    h('div.field', h('span.label', 'Ritmo'), seg(TIME_CONTROLS.map((t) => [t.id, t.label]), state.tc, (v) => (state.tc = v))),
  )
  const trainBox = h('input#opt-training', { type: 'checkbox', checked: state.training, on: { change: (e) => (state.training = e.target.checked) } })
  body.appendChild(
    h(
      'label.check',
      { for: 'opt-training' },
      trainBox,
      h('span', h('strong', 'Modo entrenamiento'), h('span.muted', { style: { display: 'block', fontSize: 'var(--fs-sm)' } }, 'Valoración tras cada jugada, pistas y deshacer. Las partidas con ayudas no cambian tu Elo.')),
    ),
  )
  body.appendChild(btn('Jugar', start, { primary: true, cls: 'btn-lg btn-block', icon: 'play' }))
  body.appendChild(
    h(
      'p.faint',
      { style: { fontSize: 'var(--fs-xs)' } },
      'El Elo de los bots es aproximado: está calibrado con partidas entre ellos y contra el limitador de Stockfish, no con el sistema de ningún portal.',
    ),
  )

  function select(id) {
    state.botId = id
    for (const c of cards) c.setAttribute('aria-pressed', String(c.dataset.id === id))
    customCard.classList.toggle('active', id === 'custom')
    renderChosen()
  }
  function currentBot() {
    return state.botId === 'custom' ? customBot(state.customElo) : botById(state.botId) || BOTS[0]
  }
  function renderChosen() {
    const b = currentBot()
    clear(chosen)
    const fav = botFavourites(b)
    chosen.append(
      botAvatar(b, 'lg'),
      h(
        'div',
        h('h3', b.name),
        h('div.num.muted', b.elo + ' Elo'),
        fav ? h('p.small', { style: { margin: '6px 0 0' } }, h('strong', 'Aperturas favoritas: '), fav) : null,
        h('div.bubble', { style: { marginTop: '8px' } }, b.hello),
      ),
    )
  }
  function start() {
    const bot = currentBot()
    let color = state.color
    if (color === 'random') color = Math.random() < 0.5 ? 'w' : 'b'
    const tc = TIME_CONTROLS.find((t) => t.id === state.tc)
    store.update({ playPrefs: { botId: state.botId, customElo: state.customElo, color: state.color, tc: state.tc, training: state.training } })
    const s = new GameSession({ bot, userColor: color, tc, training: state.training })
    app.session = s
    app.navigate('play', {})
  }
  select(state.botId)
  engines.warm()
  loadOpenings().catch(() => {})
  return { unmount() {} }
}

// ----------------------------------------------------------------- game ----
export function mountGame(root, s) {
  const settings = store.profile.settings
  const view = h('div.view')
  root.appendChild(view)
  const stage = h('div.stage.with-plates' + (store.profile.settings.evalBarInGame ? '.with-eval' : ''))
  view.appendChild(stage)
  const boardCol = h('div.board-col')
  const evalBar = new EvalBar()
  const showEval = settings.evalBarInGame
  if (showEval) boardCol.appendChild(evalBar.el)
  const stack = h('div.board-stack')
  boardCol.appendChild(stack)
  stage.appendChild(boardCol)

  // plates
  const botPlateEl = h('div.plate')
  const userPlateEl = h('div.plate')
  const boardEl = h('div')
  stack.append(botPlateEl, boardEl, userPlateEl)
  const botClock = h('div.clock')
  const userClock = h('div.clock')
  const botSub = h('div.plate-sub')
  const userSub = h('div.plate-sub')
  const thinkingEl = h('span.chip', { hidden: true }, h('span.spinner', { style: { width: '12px', height: '12px', borderWidth: '2px' } }), 'pensando')
  botPlateEl.append(botAvatar(s.bot), h('div.plate-info', h('span.plate-name', `${s.bot.name} `, h('span.faint.num', `(${s.bot.elo})`)), botSub), thinkingEl)
  userPlateEl.append(userAvatar(), h('div.plate-info', h('span.plate-name', store.profile.name || 'Tú', ' ', h('span.faint.num', `(${store.profile.ratings.bot.r})`)), userSub))
  if (s.clock) {
    botPlateEl.appendChild(botClock)
    userPlateEl.appendChild(userClock)
  }

  const board = new Board(boardEl, {
    orientation: s.userColor,
    coords: settings.coords,
    animation: settings.animation,
    showDests: settings.showDests,
    autoQueen: settings.autoQueen,
    onMove: (from, to, promo) => onUserMove(from, to, promo),
  })

  // side panel
  const side = h('div.side')
  stage.appendChild(side)
  const chatBubble = h('div.bubble.bot-say', s.bot.hello)
  const topRow = h('div.row.bot-talk', botAvatar(s.bot, 'sm'), chatBubble)
  side.appendChild(topRow)
  const coachPanel = h('div.panel')
  const coachBody = h('div.panel-body')
  coachPanel.appendChild(coachBody)
  side.appendChild(coachPanel)
  const movesPanel = h('div.panel.panel-grow')
  const movesBody = h('div.panel-body', { style: { flex: '1 1 auto' } })
  const ctrlRow = h('div.nav-row')
  movesPanel.append(movesBody, ctrlRow)
  side.appendChild(movesPanel)

  // viewing an earlier position (read-only browsing during the game)
  let viewPly = null
  let threatsOn = false
  let hintStage = 0
  let hintData = null
  let lastFeedback = null
  let destroyed = false

  function setBotSay(text) {
    chatBubble.textContent = text
    chatBubble.classList.remove('pop')
    void chatBubble.offsetWidth
    chatBubble.classList.add('pop')
  }

  function positionAt(ply) {
    // FEN after `ply` moves
    const c = new (s.chess.constructor)(s.startFen)
    for (let i = 0; i < ply; i++) c.move(uciToMove(s.moves[i]))
    return c
  }

  function render(animate = true) {
    const ply = viewPly == null ? s.moves.length : viewPly
    const browsing = viewPly != null && viewPly !== s.moves.length
    const c = browsing ? positionAt(ply) : s.chess
    const fen = c.fen()
    const last = ply > 0 ? uciToMove(s.moves[ply - 1]) : null
    board.setPosition(fen, { lastMove: last ? [last.from, last.to] : null, animate })
    if (!browsing && s.userToMove && !s.thinking) board.enableMoves(fen, s.userColor)
    else board.disableMoves()
    // badges: training feedback for the last user move
    const fb = s.feedback[ply - 1]
    if (fb && last) board.setBadges([{ sq: last.to, kind: fb.cls, html: CLS_GLYPH[fb.cls], title: CLASSES[fb.cls].label }])
    else board.setBadges([])
    // arrows
    const arrows = []
    if (!browsing && threatsOn && threatArrow) arrows.push(threatArrow)
    if (!browsing && hintData && hintStage >= 2) arrows.push({ from: hintData.from, to: hintData.to, color: 'hint' })
    board.setArrows(arrows)
    const hl = []
    if (!browsing && hintData && hintStage === 1) hl.push({ sq: hintData.from, color: 'rgba(47,109,179,.45)' })
    board.setHighlights(hl)
    // captured & clocks
    clear(botSub).appendChild(capturedNode(fen, s.botColor))
    clear(userSub).appendChild(capturedNode(fen, s.userColor))
    renderClocks()
    renderMoves(ply)
    renderControls()
    thinkingEl.hidden = !s.thinking
  }

  function renderClocks() {
    if (!s.clock) return
    const bt = s.remaining(s.botColor)
    const ut = s.remaining(s.userColor)
    botClock.textContent = fmtClock(bt)
    userClock.textContent = fmtClock(ut)
    botClock.classList.toggle('active', !s.over && s.turn === s.botColor)
    userClock.classList.toggle('active', !s.over && s.turn === s.userColor)
    botClock.classList.toggle('low', bt < 20000)
    userClock.classList.toggle('low', ut < 20000)
  }

  function renderMoves(ply) {
    clear(movesBody)
    const plies = s.sans.map((san, i) => ({ san, color: (i % 2 === 0) === (s.startFen.split(' ')[1] === 'w') ? 'w' : 'b', cls: s.feedback[i] ? s.feedback[i].cls : null }))
    if (!plies.length) {
      movesBody.appendChild(h('p.faint', s.userColor === 'w' ? 'Tú empiezas. Recuerda: centro, desarrollo y enroque.' : `${s.bot.name} empieza con blancas.`))
      return
    }
    const ml = moveList(plies, ply - 1, (i) => {
      viewPly = i + 1 === s.moves.length ? null : i + 1
      render(false)
    }, { showClasses: true, startColor: s.startFen.split(' ')[1] })
    movesBody.appendChild(ml)
    scrollToCurrent(movesBody)
  }

  function renderControls() {
    clear(ctrlRow)
    ctrlRow.append(
      iconBtn('first', 'Inicio', () => {
        viewPly = 0
        render(false)
      }),
      iconBtn('prev', 'Anterior', () => {
        const cur = viewPly == null ? s.moves.length : viewPly
        viewPly = Math.max(0, cur - 1)
        render(false)
      }),
      iconBtn('next', 'Siguiente', () => {
        const cur = viewPly == null ? s.moves.length : viewPly
        viewPly = cur + 1 >= s.moves.length ? null : cur + 1
        render(false)
      }),
      iconBtn('last', 'Posición actual', () => {
        viewPly = null
        render(false)
      }),
      iconBtn('flip', 'Girar tablero', () => board.flip()),
    )
    if (!s.over) {
      if (s.training) ctrlRow.append(iconBtn('undo', 'Deshacer jugada', () => takeback()))
      ctrlRow.append(iconBtn('handshake', 'Ofrecer tablas', () => offerDraw()), iconBtn('flag', 'Abandonar', () => resign()))
    }
  }

  // ---- coach card ----------------------------------------------------------
  function renderCoach() {
    clear(coachBody)
    if (s.over) {
      renderEnd()
      return
    }
    const box = h('div.coach', coachAvatar())
    const say = h('div.coach-say')
    box.appendChild(say)
    coachBody.appendChild(box)
    if (!s.training) {
      say.append(h('h4', 'Partida sin ayudas'), h('p', 'Juega con calma. Al terminar podrás revisar la partida jugada a jugada con el coach.'))
      return
    }
    if (lastFeedback && lastFeedback.loading) {
      say.append(h('h4', h('span.spinner'), ' Valorando tu jugada…'))
    } else if (lastFeedback && lastFeedback.ex) {
      const ex = lastFeedback.ex
      say.append(h('h4', classIcon(lastFeedback.cls), coachText(ex.title)), h('p', coachText(ex.text)))
      if (ex.tip) say.appendChild(h('p.coach-tip', ex.tip))
      const acts = h('div.btn-row', { style: { marginTop: '8px' } })
      if (['inaccuracy', 'mistake', 'blunder', 'miss'].includes(lastFeedback.cls)) {
        acts.appendChild(btn('Deshacer y pensar otra vez', () => takeback(), { icon: 'undo', cls: 'btn-sm' }))
        if (lastFeedback.p && lastFeedback.p.best) {
          acts.appendChild(
            btn('Ver la mejor', () => {
              const m = uciToMove(lastFeedback.p.best)
              board.setArrows([{ from: m.from, to: m.to, color: 'best' }])
            }, { icon: 'eye', cls: 'btn-sm' }),
          )
        }
      }
      if (aiEnabled() && lastFeedback.p) {
        acts.appendChild(btn('Explícamelo', () => askCoachAboutMove({ ply: lastFeedback.p, ex: lastFeedback.ex, game: s }), { icon: 'sparkle', cls: 'btn-sm' }))
      }
      say.appendChild(acts)
    } else {
      say.append(h('h4', 'Antes de mover'), h('p', 'Revisa los jaques, capturas y amenazas de tu rival. Después busca tus jugadas candidatas.'))
    }
    const tools = h('div.btn-row', { style: { marginTop: '10px' } })
    tools.append(
      btn(hintStage === 0 ? 'Pista' : hintStage === 1 ? 'Más pista' : hintStage === 2 ? 'Explicación' : 'Pista', () => hint(), { icon: 'hint', cls: 'btn-sm' }),
      btn(threatsOn ? 'Ocultar amenazas' : 'Ver amenazas', () => toggleThreats(), { icon: 'threat', cls: 'btn-sm' }),
    )
    coachBody.appendChild(tools)
    if (hintStage >= 3 && hintData) coachBody.appendChild(h('p.coach-tip', coachText(hintData.text)))
  }

  function renderEnd() {
    const sc = s.userScore()
    const title = sc === 1 ? '¡Has ganado!' : sc === 0 ? 'Has perdido' : 'Tablas'
    const why = { 'jaque mate': 'por jaque mate', abandono: 'por abandono', tiempo: 'por tiempo' }[s.reason] || s.reason
    const box = h('div.stack')
    box.appendChild(h('div.coach', coachAvatar(), h('div.coach-say', h('h4', title), h('p', `${capitalize(why)}. ${s.rated === false ? '' : ''}Ahora viene lo más importante: revisar la partida. Los estudios sobre cómo mejoran los jugadores coinciden en que analizar tus propias partidas es de lo que más rinde.`))))
    if (s.ratingDelta != null) box.appendChild(h('p.muted', `Tu Elo estimado: ${store.profile.ratings.bot.r} (${s.ratingDelta >= 0 ? '+' : ''}${s.ratingDelta})`))
    else if (s.assisted) box.appendChild(h('p.faint', 'Partida con ayudas: no cambia tu Elo estimado.'))
    box.appendChild(
      h(
        'div.btn-row',
        btn('Revisar partida', () => app.navigate('review', { id: s.id }), { primary: true, icon: 'analysis' }),
        btn('Revancha', () => rematch(), { icon: 'retry' }),
        btn('Nuevo rival', () => {
          app.session = null
          app.navigate('play', { setup: true })
        }),
      ),
    )
    coachBody.appendChild(box)
  }

  // ---- actions ---------------------------------------------------------------
  function onUserMove(from, to, promo) {
    const before = s.fen
    const plyIndex = s.moves.length
    const m = s.userMove(from, to, promo)
    if (!m) {
      render(false)
      return
    }
    hintStage = 0
    hintData = null
    threatArrow = null
    viewPly = null
    if (s.training) feedbackFor(plyIndex, before, m.from + m.to + (m.promotion || ''))
  }

  async function feedbackFor(plyIndex, fenBefore, uci) {
    lastFeedback = { loading: true }
    renderCoach()
    try {
      const eng = await engines.analysis()
      await loadOpenings().catch(() => {})
      const prevFb = s.feedback[plyIndex - 1]
      const p = await analyzeMoveQuick(eng, {
        fenBefore,
        uci,
        depth: 12,
        book: bookSet(),
        bookStart: s.startFen === START_FEN && plyIndex < 20 && Object.keys(s.feedback).every((k) => s.feedback[k].cls === 'book'),
        prevLoss: prevFb ? prevFb.loss : null,
      })
      if (destroyed || !p || s.moves[plyIndex] !== uci) return
      const opening = openingOf(s.moves.slice(0, plyIndex + 1))
      const ex = explainPly(p, { opening: opening ? opening.es : null })
      s.feedback[plyIndex] = { cls: p.cls, loss: p.loss }
      lastFeedback = { cls: p.cls, ex, p }
      if (showEval) evalBar.set(p.scoreAfterWhite, board.orientation)
      if ((p.cls === 'blunder' || p.cls === 'mistake') && Math.random() < 0.6) setBotSay(botLine(s.bot, 'userBlunder'))
      render(false)
      renderCoach()
    } catch (e) {
      console.warn(e)
      lastFeedback = null
      renderCoach()
    }
  }

  let threatArrow = null
  async function toggleThreats() {
    threatsOn = !threatsOn
    if (threatsOn) await computeThreat()
    render(false)
    renderCoach()
  }

  async function computeThreat() {
    threatArrow = null
    const nm = nullMoveFen(s.fen)
    if (!nm) {
      toast('Estás en jaque: primero hay que resolverlo.')
      return
    }
    const eng = await engines.analysis()
    const ev = await evalPosition(eng, { fen: nm, depth: 10, multipv: 1 })
    const l = ev.lines[0]
    if (!l) return
    const m = uciToMove(l.uci)
    threatArrow = { from: m.from, to: m.to, color: 'threat' }
    const san = pvToSan(nm, [l.uci], 1)[0]
    toast(`Si fuera su turno, tu rival jugaría ${coachText(san || l.uci)}.`)
  }

  async function hint() {
    if (!s.userToMove) return
    s.assisted = true
    s.hints++
    if (!hintData) {
      const eng = await engines.analysis()
      const ev = await evalPosition(eng, { fen: s.fen, depth: 13, multipv: 1 })
      const l = ev.lines[0]
      if (!l) return
      const m = uciToMove(l.uci)
      const f = moveFeatures(s.fen, l.uci)
      const san = pvToSan(s.fen, [l.uci], 1)[0]
      const piece = s.chess.get(m.from)
      let why = ''
      if (f) {
        if (f.mate) why = 'Es jaque mate.'
        else if (f.fork) why = 'Hace una horquilla.'
        else if (f.capture) why = 'Gana material.'
        else if (f.check) why = 'Es un jaque que obliga al rival.'
        else if (f.castle) why = 'Pone el rey a salvo.'
        else if (f.develops) why = 'Desarrolla una pieza.'
        else if (f.threats && f.threats.length) why = `Ataca ${NAMES_ART[f.threats[0].type]} de ${f.threats[0].sq}.`
      }
      hintData = { from: m.from, to: m.to, text: `La jugada del motor es ${san}. ${why}`, piece: piece && piece.type }
    }
    hintStage = Math.min(3, hintStage + 1)
    render(false)
    renderCoach()
  }

  function takeback() {
    if (!s.training) return
    s.takeback()
    lastFeedback = null
    hintStage = 0
    hintData = null
    threatArrow = null
    viewPly = null
    render(false)
    renderCoach()
  }

  async function offerDraw() {
    if (s.over) return
    if (s.moves.length < 30) {
      setBotSay('Todavía es pronto para tablas. ¡Sigamos jugando!')
      return
    }
    const eng = await engines.analysis()
    const ev = await evalPosition(eng, { fen: s.fen, depth: 10, multipv: 1 })
    const sc = ev.lines[0] ? toWhite(ev.lines[0].score, s.turn) : { cp: 0 }
    const cp = sc.mate != null ? (sc.mate > 0 ? 1000 : -1000) : sc.cp
    const botCp = s.botColor === 'w' ? cp : -cp
    if (botCp <= 30) {
      setBotSay(botLine(s.bot, 'draw'))
      s.finish('1/2-1/2', 'acuerdo')
    } else setBotSay('No, gracias. Creo que estoy mejor.')
  }

  async function resign() {
    if (s.over) return
    if (await confirmDialog('¿Abandonar la partida?', 'La partida contará como derrota.', 'Abandonar', { danger: true })) s.resign()
  }

  function rematch() {
    const ns = new GameSession({ bot: s.bot, userColor: s.userColor === 'w' ? 'b' : 'w', tc: s.tc ? TIME_CONTROLS.find((t) => t.id === s.tc.id) : null, training: s.training })
    app.session = ns
    app.navigate('play', {})
  }

  // ---- session events --------------------------------------------------------
  const off = s.on(async (ev, data) => {
    if (destroyed) return
    if (ev === 'move') {
      moveSound(data, s.chess.inCheck())
      if (data.color === s.botColor) {
        hintStage = 0
        hintData = null
        if (threatsOn) await computeThreat()
        if (s.chess.inCheck() && Math.random() < 0.3) setBotSay(botLine(s.bot, 'check'))
        else if (s.training && s.lastBotSource === 'slip' && s.lastBotLoss >= 200 && Math.random() < 0.5) setBotSay(botLine(s.bot, 'botBlunder'))
        else if (data.captured && Math.random() < 0.15) setBotSay(botLine(s.bot, 'capture'))
      }
      render(true)
      renderCoach()
    } else if (ev === 'thinking') {
      thinkingEl.hidden = !data
      if (!data) render(false)
    } else if (ev === 'tick') {
      renderClocks()
      const ut = s.remaining(s.userColor)
      if (s.turn === s.userColor && ut < 10000 && !s._warned) {
        s._warned = true
        playSound('lowtime')
      }
    } else if (ev === 'takeback') {
      render(false)
    } else if (ev === 'end') {
      // The end of the game must always show at once: nothing here may wait for
      // (or be stopped by) saving. finishAndSave computes the rating synchronously
      // and stores the game in the background.
      const saving = finishAndSave(s)
      const step = (fn) => {
        try {
          fn()
        } catch (e) {
          console.error('[end]', e)
        }
      }
      step(() => playSound('end'))
      step(() => {
        const sc = s.userScore()
        setBotSay(botLine(s.bot, sc === 1 ? 'lose' : sc === 0 ? 'win' : 'draw'))
      })
      step(() => render(false))
      step(() => renderCoach())
      step(() => showResultModal())
      const ok = await saving
      if (!ok && !destroyed) toast('No se ha podido guardar la partida en tu cuenta; queda guardada en este navegador y se volverá a intentar.')
    } else if (ev === 'error') {
      toast('El motor ha tenido un problema. Prueba a recargar la página.')
    }
  })

  function showResultModal() {
    const sc = s.userScore()
    const title = sc === 1 ? '¡Victoria!' : sc === 0 ? 'Derrota' : 'Tablas'
    const why = { 'jaque mate': 'Por jaque mate', abandono: 'Por abandono', tiempo: 'Por tiempo', acuerdo: 'Por acuerdo' }[s.reason] || capitalize(s.reason)
    const body = h(
      'div.stack',
      h('div.row', botAvatar(s.bot), h('div', h('strong', `${why}`), h('div.muted', `contra ${s.bot.name} (${s.bot.elo})`))),
      s.ratingDelta != null ? h('p', `Elo estimado: ${store.profile.ratings.bot.r} (${s.ratingDelta >= 0 ? '+' : ''}${s.ratingDelta})`) : h('p.faint', s.assisted ? 'Partida con ayudas: no cambia tu Elo.' : ''),
    )
    modal({
      title,
      body,
      actions: [
        { label: 'Cerrar' },
        { label: 'Revisar partida', primary: true, onClick: () => app.navigate('review', { id: s.id }) },
      ],
    })
  }

  // keyboard: arrows to browse
  const onKey = (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return
    if (e.key === 'ArrowLeft') {
      const cur = viewPly == null ? s.moves.length : viewPly
      viewPly = Math.max(0, cur - 1)
      render(false)
    } else if (e.key === 'ArrowRight') {
      const cur = viewPly == null ? s.moves.length : viewPly
      viewPly = cur + 1 >= s.moves.length ? null : cur + 1
      render(false)
    } else if (e.key === 'f') board.flip()
  }
  document.addEventListener('keydown', onKey)

  render(false)
  renderCoach()
  if (!s.turnStart) {
    playSound('start')
    s.start()
  } else if (s.turn === s.botColor && !s.thinking && !s.over) s.botMove()
  engines.warm()
  if (s.training) engines.analysis().catch(() => {})

  return {
    unmount() {
      destroyed = true
      off()
      document.removeEventListener('keydown', onKey)
    },
  }
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}
function capitalize(t) {
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}

/**
 * Save the finished game, update rating, stats and daily plan. Everything up to
 * the save runs synchronously (the result modal reads s.ratingDelta right after
 * the call). Never rejects: resolves true when the game reached the account (or
 * local storage when there is no account), false otherwise.
 */
export function finishAndSave(s) {
  if (s._saving) return s._saving
  s.saved = true
  let rec
  try {
    rec = s.toRecord()
  } catch (e) {
    console.error('[finish] record', e)
    s._saving = Promise.resolve(false)
    return s._saving
  }
  try {
    updateStats(s, rec)
  } catch (e) {
    console.error('[finish] stats', e)
  }
  try {
    store.activity('game')
  } catch (e) {
    console.error('[finish] activity', e)
    store.update({})
  }
  // saveGame puts the game in the local list synchronously, then writes the account
  s._saving = Promise.resolve(store.saveGame(rec))
    .then((ok) => ok !== false)
    .catch((e) => {
      console.error('[finish] save', e)
      return false
    })
  return s._saving
}

function updateStats(s, rec) {
  const p = store.profile
  if (rec.rated) {
    const sc = s.userScore()
    const nr = updateBotRating(p.ratings.bot, s.bot.elo, sc)
    s.ratingDelta = nr.delta
    p.ratings.bot.r = nr.r
    p.ratings.bot.n = nr.n
    p.ratings.bot.hist = [...(p.ratings.bot.hist || []), [Date.now(), nr.r]].slice(-200)
    rec.ratingAfter = nr.r
    rec.ratingDelta = nr.delta
  }
  const sc = s.userScore()
  if (s.practice == null) {
    if (sc === 1) p.stats.w++
    else if (sc === 0) p.stats.l++
    else p.stats.d++
    // best win without help, and results by colour
    if (sc === 1 && !s.assisted) p.stats.bestWin = Math.max(p.stats.bestWin || 0, s.bot.elo)
    p.stats.byColor = p.stats.byColor || { w: { w: 0, d: 0, l: 0 }, b: { w: 0, d: 0, l: 0 } }
    const bc = p.stats.byColor[s.userColor]
    if (bc) bc[sc === 1 ? 'w' : sc === 0 ? 'l' : 'd']++
    if (rec.opening) {
      const k = rec.opening.es
      const o = p.stats.openings[k] || { w: 0, d: 0, l: 0, color: s.userColor }
      if (sc === 1) o.w++
      else if (sc === 0) o.l++
      else o.d++
      p.stats.openings[k] = o
    }
  }
}
