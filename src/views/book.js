// Prácticas → «Del libro»: the exercises of Heisman's Everyone's 2nd Chess Book,
// chapter 2 (2.1 board vision, 2.2 checkmate vision). Content in
// src/content/heisman.js; obstacle-board moves in src/logic/vision.js.
import { h, clear, mdToDom, debugHook, fmtClock } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { Chess } from '../core/chess.js'
import { Board } from '../ui/board.js'
import { BOOK, BOOK_EX, BOOK_GROUPS, bookExById, tourOrder } from '../content/heisman.js'
import { fenMap, mapFen, pieceDests, moved, shortestRoutes, pawnAttacks, randomHunt, randomField } from '../logic/vision.js'
import { engineGame, GOAL_TEXT } from '../logic/vsengine.js'
import { play as playSound } from '../core/sound.js'
import { btn, coachAvatar, miniBoard, starsNode, seg } from '../ui/components.js'
import { ICONS } from '../ui/icons.js'

const PIECE_NAMES = { R: 'Torre', B: 'Alfil', K: 'Rey', Q: 'Dama', N: 'Caballo' }
const GREEN = 'rgba(95,158,59,.6)'
const RED = 'rgba(207,61,61,.55)'
const YELLOW = 'rgba(255,190,40,.6)'
const KIND_TXT = { hunt: 'Captura con el mínimo de jugadas', random: 'Posiciones al azar', field: 'Marca casillas', tour: 'Contrarreloj', mateSq: 'Marca los mates', ladder: 'Juega la línea del libro', engine: 'Contra Stockfish' }

const results = () => store.profile.book || {}
function save(id, fn) {
  store.mutate((p) => {
    p.book = p.book || {}
    const r = p.book[id] || {}
    fn(r)
    r.last = Date.now()
    p.book[id] = r
  })
  store.activity && store.activity('practice')
}

/** Cover FEN for the list thumbnails. */
function thumbFen(e) {
  if (e.fen) return e.fen
  if (e.kind === 'field') return '8/8/2p5/8/3Q4/8/5P2/8 w - - 0 1'
  if (e.id === 'h-ntour') return '8/8/5p2/8/8/8/8/1N6 w - - 0 1'
  return '8/8/1p6/8/8/5R2/8/8 w - - 0 1'
}

// ------------------------------------------------------------ list part ----
/** Section for the Prácticas page. */
export function bookSection() {
  const wrap = h('div')
  const res = results()
  for (const g of BOOK_GROUPS) {
    const ex = BOOK_EX.filter((e) => e.group === g.id)
    const sec = h('section.step')
    const done = ex.filter((e) => res[e.id] && res[e.id].done).length
    sec.appendChild(
      h(
        'div.step-head',
        h('div', h('h3', `Del libro · ${g.title}`), h('p.muted', g.desc, ' ', h('span.faint', `Fuente: ${BOOK.cite}.`))),
        h('span.chip.num', `${done}/${ex.length}`),
      ),
    )
    const grid = h('div.drill-grid')
    for (const e of ex) {
      const r = res[e.id]
      grid.appendChild(
        h(
          'button.drill-card' + (r && r.done ? '.done' : ''),
          { type: 'button', dataset: { book: e.id }, on: { click: () => app.navigate('practice', { book: e.id }) } },
          miniBoard(thumbFen(e)),
          h(
            'span.drill-txt',
            h('strong', (e.num ? `${e.num}. ` : '') + e.title),
            h('span.muted', KIND_TXT[e.kind] + (e.extra ? ' · posición nuestra' : e.page ? ` · pág. ${e.page}` : '')),
            h('span.drill-meta', r && r.stars != null ? starsNode(r.stars) : null, h('span.faint', metaTxt(e, r))),
          ),
        ),
      )
    }
    sec.appendChild(grid)
    wrap.appendChild(sec)
  }
  return wrap
}

function metaTxt(e, r) {
  if (!r) return 'Sin hacer'
  if (e.kind === 'tour') return r.best ? `Mejor tiempo: ${fmtClock(r.best)}` : 'Sin terminar'
  if (e.kind === 'random' || e.kind === 'field') return r.best != null ? `Mejor serie: ${r.best}/${e.rounds}` : 'Sin terminar'
  return r.done ? 'Hecho' : 'Sin terminar'
}

// ---------------------------------------------------------- page shell ----
export function mountBook(root, id) {
  const e = bookExById(id)
  if (!e) return null
  const view = h('div.view')
  root.appendChild(view)
  const head = h('div.drill-head-stars')
  const setHeadStars = () => {
    const r = results()[e.id]
    clear(head)
    if (r && r.stars != null) head.appendChild(starsNode(r.stars))
  }
  setHeadStars()
  view.appendChild(
    h(
      'div.lesson-head',
      h('button.btn.btn-ghost', { type: 'button', on: { click: () => app.navigate('practice', {}) } }, h('span', { html: ICONS.prev, style: { display: 'inline-flex' } }), 'Prácticas'),
      h('div.lesson-title', h('span.faint', `Heisman · ${e.group}${e.num ? ` · ejercicio ${e.num}` : ''}`), h('strong', e.title)),
      head,
    ),
  )
  const stage = h('div.stage.lesson-stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.appendChild(boardEl)
  col.appendChild(stack)
  const side = h('div.side.lesson-side')
  stage.append(col, side)
  view.appendChild(stage)
  const s = store.profile.settings
  const board = new Board(boardEl, { orientation: 'w', coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: true, drawable: false })
  const panel = h('div.panel.panel-grow')
  const body = h('div.panel-body.stack')
  panel.appendChild(body)
  side.appendChild(panel)
  body.appendChild(h('div.coach', coachAvatar(), h('div.coach-say', h('h4', e.title), mdToDom(e.intro))))
  const status = h('p.drill-status.num')
  const feedback = h('div')
  const acts = h('div.btn-row')
  const extra = h('div.stack')
  body.append(status, feedback, acts, extra)
  const idx = BOOK_EX.indexOf(e)
  const next = BOOK_EX[idx + 1]
  const nextBtn = (primary) => (next ? btn('Siguiente ejercicio', () => app.navigate('practice', { book: next.id }), { icon: 'next', primary }) : btn('Todas las prácticas', () => app.navigate('practice', {}), { primary }))
  const foot = h('p.faint.small', e.extra ? `Posición nuestra, inspirada en ${BOOK.cite}.` : `${BOOK.cite}${e.page ? `, pág. ${e.page}` : ''}. Posición del libro; el texto de la explicación es nuestro.`)
  const ctx = { e, board, boardEl, status, feedback, acts, extra, nextBtn, setHeadStars, stack }
  const runner = { hunt: mountHunt, random: mountRandom, field: mountField, tour: mountTour, mateSq: mountMateSq, ladder: mountLadder, engine: mountEngine }[e.kind]
  const inst = runner(ctx) || {}
  body.appendChild(foot)
  return {
    unmount() {
      inst.destroy && inst.destroy()
      board.destroy && board.destroy()
    },
  }
}

const listY = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0] || '')

function resultBox(ok, stars, ...lines) {
  return h('div.drill-result.' + (ok ? 'ok' : 'ko'), stars != null ? starsNode(stars) : null, ...lines.filter(Boolean).map((l) => (l instanceof Node ? l : h('p.' + (ok ? 'good-txt' : 'bad-txt'), l))))
}

// ----------------------------------------------- obstacle-board helper ----
/**
 * A single piece moved by its own geometry on an obstacle board.
 * opts: {fen, from, target, forbidden, onMove(to, n), color}
 */
function pieceRunner(board, { fen, from, target, forbidden = null, onMove, onIllegal }) {
  let map = fenMap(fen)
  let at = from
  const path = []
  const hist = []
  const dests = () => {
    // forbidden squares stay as destinations so a wrong try can be punished
    return pieceDests(map, at).filter((t) => t === target || !map[t] || (forbidden && forbidden.has(t)))
  }
  const render = (last) => {
    board.setPosition(mapFen(map), { lastMove: last, check: false })
    board.setMovable(active ? 'both' : null, active ? new Map([[at, dests()]]) : new Map())
  }
  let active = true
  board.opts.onMove = (f, t) => {
    if (!active || f !== at) return render()
    if ((forbidden && forbidden.has(t)) || (map[t] && t !== target)) {
      onIllegal && onIllegal(t)
      return render()
    }
    hist.push({ map, at })
    const cap = t === target
    map = moved(map, at, t)
    at = t
    path.push(t)
    playSound(cap ? 'capture' : 'move')
    render([f, t])
    onMove && onMove(t, path.length)
  }
  render()
  return {
    get at() {
      return at
    },
    get path() {
      return path.slice()
    },
    get map() {
      return map
    },
    undo() {
      const h0 = hist.pop()
      if (!h0) return
      map = h0.map
      at = h0.at
      path.pop()
      active = true
      render()
    },
    reset(newFen = fen, newFrom = from) {
      fen = newFen
      from = newFrom
      map = fenMap(fen)
      at = from
      path.length = 0
      hist.length = 0
      active = true
      render()
    },
    setTarget(t) {
      target = t
      render()
    },
    stop() {
      active = false
      render()
    },
  }
}

const routeTxt = (e, path) => (fenMap(e.fen || '')[e.from] || 'wN')[1].replace('P', '') + path.join('-')

// --------------------------------------------------------------- hunt ----
function mountHunt({ e, board, status, feedback, acts, extra, nextBtn, setHeadStars }) {
  let fen = e.fen
  const strict = !!e.routes || e.id.startsWith('h-obst') || e.id === 'h-corner'
  let info = shortestRoutes(fenMap(fen), e.from, e.target, { maxPaths: 2000 })
  const found = new Set()
  let finished = false
  let usedSolution = false
  const need = () => (e.routes ? new Set(info.paths.map((p) => p.join('-'))).size : 1)
  const upd = () => {
    const n = runner.path.length
    let txt = `Jugadas: ${n}`
    if (strict) txt += ` · objetivo: capturar en ${info.dist}`
    if (e.routes && need() > 1) txt += ` · rutas encontradas: ${found.size}/${need()}`
    status.textContent = txt
  }
  const runner = pieceRunner(board, {
    fen,
    from: e.from,
    target: e.target,
    onIllegal: () => playSound('wrong'),
    onMove: (to, n) => {
      if (to === e.target) return captured(n)
      if (strict && n >= info.dist) {
        playSound('wrong')
        clear(feedback).appendChild(resultBox(false, null, `Con ${n} jugadas no has llegado: se puede capturar en ${info.dist}. Deshaz o empieza de nuevo.`))
        runner.stop()
      }
      upd()
    },
  })
  function captured(n) {
    runner.stop()
    const key = runner.path.join('-')
    if (n > info.dist && strict) {
      playSound('wrong')
      clear(feedback).appendChild(resultBox(false, null, `Capturado en ${n}, pero se puede en ${info.dist}. Prueba otra vez.`))
      return upd()
    }
    if (e.routes && found.has(key)) {
      playSound('wrong')
      clear(feedback).appendChild(resultBox(false, null, 'Esa ruta ya la habías encontrado. Busca otra distinta.'))
      return upd()
    }
    found.add(key)
    playSound('correct')
    upd()
    if (e.routes && found.size < need()) {
      clear(feedback).appendChild(resultBox(true, null, `¡Bien! ${routeTxt(e, runner.path)}. Te falta${need() - found.size > 1 ? 'n' : ''} ${need() - found.size} ruta${need() - found.size > 1 ? 's' : ''}.`))
      setTimeout(() => !finished && (runner.reset(fen), upd()), 900)
      return
    }
    finished = true
    const stars = usedSolution ? 1 : n <= info.dist ? 3 : n <= info.dist + 2 ? 2 : 1
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
      r.best = r.best ? Math.min(r.best, n) : n
    })
    setHeadStars()
    const msg =
      n <= info.dist
        ? e.routes && need() > 1
          ? `¡Las ${need()} rutas! Todas en ${info.dist} jugadas.`
          : `¡Capturado en ${n} jugadas, el mínimo!`
        : `¡Capturado en ${n} jugadas! El mínimo es ${info.dist}: ¿encuentras un camino más corto?`
    clear(feedback).appendChild(resultBox(true, stars, msg, e.book ? h('p.muted', h('strong', 'En el libro: '), e.book) : null, n > info.dist ? h('p.muted', `Una ruta mínima: ${routeTxt(e, info.paths[0])}.`) : null))
    clear(acts).append(btn('Repetir', restart, { icon: 'retry', cls: 'btn-sm' }), nextBtn(true))
  }
  function restart() {
    finished = false
    usedSolution = false
    found.clear()
    clear(feedback)
    runner.reset(fen)
    board.setArrows([])
    controls()
    upd()
  }
  function showSolution() {
    usedSolution = true
    const p = [e.from, ...info.paths[0]]
    board.setArrows(p.slice(1).map((t, i) => ({ from: p[i], to: t, color: 'hint' })))
    clear(feedback).appendChild(resultBox(false, null, h('p.muted', `Una ruta mínima (${info.dist} jugadas): ${routeTxt(e, info.paths[0])}.`), e.book ? h('p.muted', h('strong', 'En el libro: '), e.book) : null))
  }
  function controls() {
    clear(acts).append(
      btn('Deshacer', () => (clear(feedback), runner.undo(), upd()), { icon: 'prev', cls: 'btn-sm' }),
      btn('Empezar de nuevo', restart, { icon: 'retry', cls: 'btn-sm' }),
      btn('Ver solución', showSolution, { icon: 'hint', cls: 'btn-sm btn-ghost' }),
    )
  }
  controls()
  if (e.easier) {
    extra.appendChild(
      h(
        'div.btn-row',
        h('span.faint.small', 'Versión fácil (del libro):'),
        ...e.easier.map((sq) =>
          btn(`Quitar ${sq}`, () => {
            const m = fenMap(e.fen)
            delete m[sq]
            fen = mapFen(m)
            info = shortestRoutes(m, e.from, e.target, { maxPaths: 2000 })
            restart()
          }, { cls: 'btn-sm btn-ghost' }),
        ),
        btn('Original', () => {
          fen = e.fen
          info = shortestRoutes(fenMap(fen), e.from, e.target, { maxPaths: 2000 })
          restart()
        }, { cls: 'btn-sm btn-ghost' }),
      ),
    )
  }
  upd()
  debugHook('bookPage', { id: e.id, kind: e.kind, get info() { return info }, get path() { return runner.path }, get at() { return runner.at } })
}

// ------------------------------------------------------------- random ----
function mountRandom({ e, board, status, feedback, acts, extra, nextBtn, setHeadStars }) {
  let type = e.pieces[0]
  let round = 0
  let good = 0
  let cur = null
  let runner = null
  let locked = false
  const pick = h('div')
  extra.append(h('span.faint.small', 'Pieza:'), pick)
  const mkSeg = () => clear(pick).appendChild(seg(e.pieces.map((p) => [p, PIECE_NAMES[p]]), type, (v) => ((type = v), start())))
  if (e.pieces.length > 1) mkSeg()
  const upd = () => (status.textContent = `Ronda ${Math.min(round + 1, e.rounds)} de ${e.rounds} · en el mínimo: ${good} · jugadas: ${runner ? runner.path.length : 0}`)
  function newRound() {
    locked = false
    board.setArrows([])
    cur = randomHunt(type, { obstacles: e.obstacles || 0, minDist: e.minDist || 1, maxDist: type === 'N' ? 5 : 4 })
    clear(feedback)
    if (!runner)
      runner = pieceRunner(board, {
        fen: cur.fen,
        from: cur.from,
        target: cur.target,
        onIllegal: () => playSound('wrong'),
        onMove: (to, n) => {
          if (locked) return
          if (to === cur.target) return done(n)
          if (n >= cur.dist) {
            locked = true
            runner.stop()
            playSound('wrong')
            const p = shortestRoutes(fenMap(cur.fen), cur.from, cur.target).paths[0]
            board.setArrows([cur.from, ...p].slice(1).map((t, i) => ({ from: [cur.from, ...p][i], to: t, color: 'hint' })))
            clear(feedback).appendChild(resultBox(false, null, `Se podía en ${cur.dist}: mira las flechas.`))
            clear(acts).append(btn('Siguiente', advance, { primary: true, icon: 'next' }))
          }
          upd()
        },
      })
    else {
      runner.setTarget(cur.target)
      runner.reset(cur.fen, cur.from)
    }
    clear(acts).append(btn('Deshacer', () => runner.undo() || upd(), { icon: 'prev', cls: 'btn-sm' }))
    status.textContent = ''
    upd()
    extraHint.textContent = `Mínimo: ${cur.dist} jugada${cur.dist > 1 ? 's' : ''}.`
  }
  const extraHint = h('p.drill-goal')
  extra.appendChild(extraHint)
  function done(n) {
    locked = true
    runner.stop()
    playSound('correct')
    good++
    clear(feedback).appendChild(resultBox(true, null, `¡Capturado en ${n}!`))
    upd()
    setTimeout(advance, 650)
  }
  function advance() {
    round++
    if (round >= e.rounds) return finish()
    newRound()
  }
  function finish() {
    const stars = good >= e.rounds ? 3 : good >= e.rounds * 0.7 ? 2 : good >= e.rounds * 0.4 ? 1 : 0
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
      r.best = Math.max(r.best || 0, good)
    })
    setHeadStars()
    status.textContent = ''
    extraHint.textContent = ''
    clear(feedback).appendChild(resultBox(stars > 0, stars, `${good} de ${e.rounds} en el mínimo de jugadas con ${PIECE_NAMES[type].toLowerCase()}.`, h('p.muted', 'Cambia de pieza para seguir: el libro recomienda pasar por todas.')))
    clear(acts).append(btn('Otra serie', start, { icon: 'retry', primary: stars < 3 }), nextBtn(stars === 3))
  }
  function start() {
    round = 0
    good = 0
    newRound()
  }
  start()
  debugHook('bookPage', { id: e.id, kind: e.kind, get cur() { return cur }, get path() { return runner.path }, get at() { return runner.at }, get route() { return shortestRoutes(runner.map, runner.at, cur.target).paths[0] } })
}

// -------------------------------------------------------------- field ----
function mountField({ e, board, boardEl, status, feedback, acts, extra, nextBtn, setHeadStars }) {
  let type = e.pieces[0]
  let round = 0
  let perfect = 0
  let cur = null
  let hits = new Set()
  let errors = 0
  let active = false
  const pick = h('div')
  extra.append(h('span.faint.small', 'Pieza:'), pick)
  pick.appendChild(seg(e.pieces.map((p) => [p, PIECE_NAMES[p]]), type, (v) => ((type = v), start())))
  board.opts.interactive = false
  const paint = (wrongSq) =>
    board.setHighlights([...[...hits].map((sq) => ({ sq, color: GREEN })), ...(wrongSq ? [{ sq: wrongSq, color: RED }] : [])])
  const upd = () => (status.textContent = `Ronda ${Math.min(round + 1, e.rounds)} de ${e.rounds} · casillas: ${hits.size}/${cur ? cur.dests.length : 0} · fallos: ${errors}`)
  function newRound() {
    cur = randomField(type)
    hits = new Set()
    errors = 0
    active = true
    board.setPosition(cur.fen, { animate: false, check: false })
    board.setHighlights([{ sq: cur.sq, color: YELLOW }])
    clear(feedback)
    clear(acts).append(btn('Rendirse', giveUp, { cls: 'btn-sm btn-ghost' }))
    upd()
  }
  function giveUp() {
    active = false
    board.setHighlights([...cur.dests.map((sq) => ({ sq, color: hits.has(sq) ? GREEN : YELLOW }))])
    clear(feedback).appendChild(resultBox(false, null, 'En amarillo, las casillas que faltaban.'))
    clear(acts).append(btn('Siguiente', advance, { primary: true, icon: 'next' }))
  }
  const onDown = (ev) => {
    if (!active) return
    const sq = board.pointToSq(ev.clientX, ev.clientY)
    if (!sq || hits.has(sq) || sq === cur.sq) return
    if (cur.dests.includes(sq)) {
      hits.add(sq)
      playSound('move')
      paint()
      if (hits.size === cur.dests.length) {
        active = false
        if (!errors) perfect++
        playSound('correct')
        clear(feedback).appendChild(resultBox(true, null, errors ? `Completo, con ${errors} fallo${errors > 1 ? 's' : ''}.` : '¡Completo y sin fallos!'))
        setTimeout(advance, 800)
      }
    } else {
      errors++
      playSound('wrong')
      paint(sq)
    }
    upd()
  }
  boardEl.addEventListener('pointerdown', onDown)
  function advance() {
    round++
    if (round >= e.rounds) return finish()
    newRound()
  }
  function finish() {
    const stars = perfect >= e.rounds ? 3 : perfect >= e.rounds * 0.6 ? 2 : perfect >= 1 ? 1 : 0
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
      r.best = Math.max(r.best || 0, perfect)
    })
    setHeadStars()
    status.textContent = ''
    clear(feedback).appendChild(resultBox(stars > 0, stars, `${perfect} de ${e.rounds} rondas sin ningún fallo.`))
    clear(acts).append(btn('Otra serie', start, { icon: 'retry', primary: stars < 3 }), nextBtn(stars === 3))
  }
  function start() {
    round = 0
    perfect = 0
    newRound()
  }
  start()
  debugHook('bookPage', { id: e.id, kind: e.kind, get cur() { return cur } })
  return { destroy: () => boardEl.removeEventListener('pointerdown', onDown) }
}

// --------------------------------------------------------------- tour ----
function mountTour({ e, board, boardEl, stack, status, feedback, acts, extra, nextBtn, setHeadStars }) {
  const map0 = fenMap(e.fen)
  const forb = pawnAttacks(map0, 'w')
  for (const sq in map0) if (map0[sq] === 'wP') forb.add(sq)
  const order = tourOrder(forb).filter((sq) => sq !== e.from)
  let i = 0
  let t0 = 0
  let penalty = 0
  let bad = 0
  let timer = null
  let running = false
  let showForb = false
  const clock = h('div.vision-target.num', '0:00')
  const where = h('span.faint.num')
  // clock and next square above the board, so they stay visible on phones
  stack.insertBefore(h('div.vision-hud', clock, h('div.vision-meta', where)), boardEl)
  const runner = pieceRunner(board, {
    fen: e.fen,
    from: e.from,
    target: null,
    forbidden: forb,
    onIllegal: (sq) => {
      if (!running) return
      penalty += 10000
      bad++
      playSound('wrong')
      board.setHighlights([...marks(), { sq, color: RED }])
      upd()
    },
    onMove: (to) => {
      if (!running) start(true)
      if (to === order[i]) {
        i++
        playSound(i >= order.length ? 'correct' : 'move')
        if (i >= order.length) return finish()
      }
      board.setHighlights(marks())
      upd()
    },
  })
  const marks = () => [...(showForb ? [...forb].map((sq) => ({ sq, color: 'rgba(120,120,120,.45)' })) : []), ...(order[i] ? [{ sq: order[i], color: YELLOW }] : [])]
  const elapsed = () => (running ? Date.now() - t0 : 0) + penalty
  const upd = () => {
    status.textContent = `Casilla ${Math.min(i + 1, order.length)} de ${order.length}: ${order[i] || '—'} · saltos: ${runner.path.length} · penalizaciones: ${bad}`
    where.textContent = order[i] ? `Ve a ${order[i]} (${i + 1}/${order.length}) · +${bad * 10} s` : ''
  }
  function start(already) {
    running = true
    t0 = Date.now()
    penalty = 0
    bad = 0
    clearInterval(timer)
    timer = setInterval(() => (clock.textContent = fmtClock(elapsed())), 250)
    if (!already) reset()
  }
  function reset() {
    i = 0
    clear(feedback)
    runner.reset()
    board.setHighlights(marks())
    upd()
  }
  function finish() {
    const total = elapsed()
    running = false
    clearInterval(timer)
    clock.textContent = fmtClock(total)
    runner.stop()
    const prev = (results()[e.id] || {}).best
    const stars = showForb ? 1 : total <= 180000 ? 3 : total <= 300000 ? 2 : 1
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
      if (!showForb) r.best = r.best ? Math.min(r.best, total) : total
      r.tries = (r.tries || 0) + 1
    })
    setHeadStars()
    clear(feedback).appendChild(
      resultBox(
        true,
        stars,
        `¡Recorrido completo en ${fmtClock(total)}! (${runner.path.length} saltos, ${bad} penalizaciones)`,
        showForb ? h('p.muted', 'Con las casillas prohibidas a la vista no cuenta para el récord.') : prev ? h('p.muted', total < prev ? `Has mejorado tu récord (${fmtClock(prev)}).` : `Tu récord: ${fmtClock(prev)}.`) : null,
        h('p.muted', e.book),
      ),
    )
    clear(acts).append(btn('Otra vez', again, { icon: 'retry', primary: true }), nextBtn(false))
  }
  function again() {
    running = false
    clearInterval(timer)
    clock.textContent = '0:00'
    reset()
    clear(acts).append(btn('Empezar de nuevo', again, { icon: 'retry', cls: 'btn-sm' }))
  }
  clear(acts).append(btn('Empezar de nuevo', again, { icon: 'retry', cls: 'btn-sm' }))
  extra.appendChild(
    h(
      'label.small',
      h('input', { type: 'checkbox', on: { change: (ev) => ((showForb = ev.target.checked), board.setHighlights(marks())) } }),
      ' Mostrar las casillas prohibidas (para aprender; no cuenta para el récord)',
    ),
  )
  extra.appendChild(h('p.faint.small', 'El reloj empieza con tu primer salto.'))
  board.setHighlights(marks())
  upd()
  debugHook('bookPage', { id: e.id, kind: e.kind, order, forb: [...forb], get i() { return i }, get path() { return runner.path }, get at() { return runner.at }, get route() { return order[i] ? shortestRoutes({ [runner.at]: 'bN' }, runner.at, order[i], { forbidden: forb }).paths[0] : null } })
  return { destroy: () => clearInterval(timer) }
}

// ------------------------------------------------------------- mateSq ----
function mountMateSq({ e, board, boardEl, status, feedback, acts, nextBtn, setHeadStars }) {
  const c = new Chess(e.fen)
  const moves = c.moves({ verbose: true }).filter((m) => m.from === e.from)
  const verdict = {}
  for (const m of moves) {
    c.move(m)
    verdict[m.to] = c.isCheckmate() ? 'mate' : c.isStalemate() ? 'stale' : c.inCheck() ? 'check' : 'none'
    c.undo()
  }
  const mates = Object.keys(verdict).filter((sq) => verdict[sq] === 'mate')
  const pieceName = { q: 'la dama', r: 'la torre', b: 'el alfil', n: 'el caballo' }[c.get(e.from).type] || 'la pieza'
  const hits = new Set()
  const misses = new Set()
  let active = true
  board.opts.interactive = false
  board.setPosition(e.fen, { animate: false, check: false })
  const paint = () => board.setHighlights([{ sq: e.from, color: YELLOW }, ...[...hits].map((sq) => ({ sq, color: GREEN })), ...[...misses].map((sq) => ({ sq, color: RED }))])
  // like the book: white pawns for the right guesses, black pawns for the wrong ones
  const pawnFen = () => {
    const m = fenMap(e.fen)
    for (const sq of hits) m[sq] = 'wP'
    for (const sq of misses) if (!m[sq]) m[sq] = 'bP'
    return mapFen(m)
  }
  let pawns = true
  const draw = () => {
    board.setPosition(pawns ? pawnFen() : e.fen, { animate: false, check: false })
    paint()
  }
  const upd = () => (status.textContent = `Mates encontrados: ${hits.size} de ${mates.length} · fallos: ${misses.size}`)
  const why = (sq) => {
    const v = verdict[sq]
    if (!v) return `${pieceName[0].toUpperCase() + pieceName.slice(1)} no puede ir a ${sq}.`
    if (v === 'stale') return `En ${sq} no es mate: el rey negro no está en jaque y no tiene jugadas. ¡Ahogado, tablas!`
    if (v === 'check') {
      c.move({ from: e.from, to: sq })
      const esc = c.moves({ verbose: true }).map((m) => m.san)
      c.undo()
      return `En ${sq} es jaque, pero no mate: las negras pueden jugar ${esc.slice(0, 3).join(', ')}.`
    }
    return `En ${sq} ni siquiera es jaque.`
  }
  const onDown = (ev) => {
    if (!active) return
    const sq = board.pointToSq(ev.clientX, ev.clientY)
    if (!sq || sq === e.from || hits.has(sq) || misses.has(sq)) return
    if (verdict[sq] === 'mate') {
      hits.add(sq)
      playSound('correct')
      clear(feedback)
    } else {
      if (c.get(sq)) return // a piece: ignore the tap
      misses.add(sq)
      playSound('wrong')
      clear(feedback).appendChild(resultBox(false, null, why(sq)))
    }
    draw()
    upd()
    if (hits.size === mates.length) finish()
  }
  boardEl.addEventListener('pointerdown', onDown)
  function finish() {
    active = false
    const stars = misses.size === 0 ? 3 : misses.size <= 2 ? 2 : 1
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
    })
    setHeadStars()
    const stale = Object.keys(verdict).filter((sq) => verdict[sq] === 'stale')
    clear(feedback).appendChild(
      resultBox(
        true,
        stars,
        `${mates.length > 1 ? `¡Los ${mates.length} mates!` : '¡Encontrado! Solo había un mate.'} ${misses.size ? `Con ${misses.size} fallo${misses.size > 1 ? 's' : ''}.` : 'Sin fallos.'}`,
        h('p.muted', `Mates: ${mates.sort().join(', ')}.${stale.length ? ` Cuidado con ${listY(stale.sort())}: ahí sería ahogado.` : ''}`),
      ),
    )
    clear(acts).append(btn('Repetir', restart, { icon: 'retry', cls: 'btn-sm' }), nextBtn(true))
  }
  function restart() {
    hits.clear()
    misses.clear()
    active = true
    clear(feedback)
    controls()
    draw()
    upd()
  }
  function controls() {
    clear(acts).append(
      btn('Empezar de nuevo', restart, { icon: 'retry', cls: 'btn-sm' }),
      btn('Ver solución', () => {
        active = false
        board.setPosition(e.fen, { animate: false, check: false })
        board.setHighlights([{ sq: e.from, color: YELLOW }, ...mates.map((sq) => ({ sq, color: GREEN }))])
        clear(feedback).appendChild(resultBox(false, null, h('p.muted', `Las jugadas que dan mate van a: ${mates.sort().join(', ')}.`)))
      }, { icon: 'hint', cls: 'btn-sm btn-ghost' }),
      btn('Peones on/off', () => ((pawns = !pawns), draw()), { cls: 'btn-sm btn-ghost', title: 'Mostrar u ocultar los peones que marcan tus intentos' }),
    )
  }
  controls()
  draw()
  upd()
  debugHook('bookPage', { id: e.id, kind: e.kind, mates })
  return { destroy: () => boardEl.removeEventListener('pointerdown', onDown) }
}

// ------------------------------------------------------------- ladder ----
function mountLadder({ e, board, status, feedback, acts, nextBtn, setHeadStars }) {
  const c = new Chess(e.fen)
  let ply = 0
  let errors = 0
  let busy = false
  const timers = []
  const render = (last) => {
    board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null })
    if (!busy && ply < e.line.length) board.enableMoves(c.fen(), 'w')
    else board.disableMoves()
    const n = Math.floor(ply / 2) + 1
    status.textContent = ply < e.line.length ? `Jugada ${n} de ${Math.ceil(e.line.length / 2)} · fallos: ${errors}` : ''
  }
  board.opts.onMove = (from, to, promo) => {
    if (busy) return render()
    let m
    try {
      m = c.move({ from, to, promotion: promo })
    } catch (err) {
      m = null
    }
    if (!m) return render()
    if (m.san !== e.line[ply]) {
      c.undo()
      errors++
      playSound('wrong')
      clear(feedback).appendChild(resultBox(false, null, 'No es la jugada del ejemplo. Busca un jaque con la torre que no está cortando al rey: la otra ya le cierra la fila de abajo.'))
      return render()
    }
    playSound(c.inCheck() ? 'check' : 'move')
    ply++
    clear(feedback)
    board.setArrows([])
    if (c.isCheckmate()) return finish(m)
    busy = true
    render(m)
    timers.push(
      setTimeout(() => {
        const r = c.move(e.line[ply])
        ply++
        busy = false
        playSound('move')
        render(r)
      }, 550),
    )
  }
  function finish(m) {
    busy = true
    render(m)
    playSound('correct')
    const stars = errors === 0 ? 3 : errors <= 2 ? 2 : 1
    save(e.id, (r) => {
      r.done = true
      r.stars = Math.max(r.stars || 0, stars)
    })
    setHeadStars()
    clear(feedback).appendChild(
      resultBox(true, stars, `¡Jaque mate! ${e.line.filter((_, k) => k % 2 === 0).join(' ')}`, h('p.muted', 'Fíjate en la idea: una torre corta una fila y la otra da jaque en la siguiente. Al final el rey está en jaque y no tiene ninguna casilla: eso es el mate, no «que lo ataque una torre».')),
    )
    clear(acts).append(btn('Repetir', restart, { icon: 'retry', cls: 'btn-sm' }), nextBtn(true))
  }
  function restart() {
    timers.forEach(clearTimeout)
    c.load(e.fen)
    ply = 0
    errors = 0
    busy = false
    clear(feedback)
    board.setArrows([])
    controls()
    render()
  }
  function controls() {
    clear(acts).append(
      btn('Pista', () => {
        const m = new Chess(c.fen()).move(e.line[ply])
        board.setArrows([{ from: m.from, to: m.to, color: 'hint' }])
        errors++
      }, { icon: 'hint', cls: 'btn-sm' }),
      btn('Empezar de nuevo', restart, { icon: 'retry', cls: 'btn-sm' }),
    )
  }
  controls()
  render()
  debugHook('bookPage', { id: e.id, kind: e.kind, chess: c })
  return { destroy: () => timers.forEach(clearTimeout) }
}

// ------------------------------------------------------------- engine ----
function mountEngine({ e, board, status, feedback, acts, nextBtn, setHeadStars }) {
  let hints = 0
  const goal = h('p.drill-goal', h('strong', 'Objetivo: '), `${GOAL_TEXT[e.goal]}. Tres estrellas en ${e.stars[0]} jugadas o menos, dos en ${e.stars[1]}; máximo ${e.maxMoves}.`)
  feedback.before(goal)
  const controls = () =>
    clear(acts).append(
      btn('Pista', () => (hints++, game.hint()), { icon: 'hint', cls: 'btn-sm' }),
      btn('Repetir', () => ((hints = 0), clear(feedback), controls(), game.restart()), { icon: 'retry', cls: 'btn-sm' }),
    )
  const game = engineGame({
    board,
    fen: e.fen,
    goal: e.goal,
    maxMoves: e.maxMoves,
    onChange: (st) => {
      if (!st.over) status.textContent = st.thinking ? 'El motor está pensando…' : `Jugadas: ${st.userMoves} · tres estrellas hasta ${e.stars[0]}`
    },
    onEnd: ({ ok, msg, userMoves }) => {
      const raw = ok ? (userMoves <= e.stars[0] ? 3 : userMoves <= e.stars[1] ? 2 : 1) : 0
      const stars = ok ? Math.max(1, raw - (hints ? 1 : 0)) : 0
      if (ok)
        save(e.id, (r) => {
          r.done = true
          r.stars = Math.max(r.stars || 0, stars)
          r.best = r.best ? Math.min(r.best, userMoves) : userMoves
        })
      setHeadStars()
      status.textContent = ''
      clear(feedback).appendChild(resultBox(ok, stars, msg, ok && hints ? h('p.faint.small', 'Has usado pistas: una estrella menos.') : null))
      clear(acts).append(btn('Repetir', () => ((hints = 0), clear(feedback), controls(), game.restart()), { icon: 'retry', primary: !ok }), nextBtn(ok))
    },
  })
  controls()
  debugHook('bookPage', { id: e.id, kind: e.kind })
  return { destroy: () => game.destroy() }
}
