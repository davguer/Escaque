// Prácticas: positions to play against Stockfish with a concrete goal, like the drills
// a chess teacher sets. Each drill can be repeated until it earns three stars.
import { h, clear, mdToDom, debugHook } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { Board } from '../ui/board.js'
import { DRILLS, DRILL_GROUPS, drillById, drillStars } from '../content/drills.js'
import { lessonById } from '../content/lessons.js'
import { engineGame, GOAL_TEXT } from '../logic/vsengine.js'
import { btn, coachAvatar, miniBoard, starsNode, progressBar } from '../ui/components.js'
import { ICONS } from '../ui/icons.js'
import { bookSection, mountBook } from './book.js'

const LEVEL_TXT = ['', 'Básica', 'Intermedia', 'Reto']

export function mount(root, params = {}) {
  if (params.vision) return mountVision(root, params.vision)
  if (params.book) {
    const r = mountBook(root, params.book)
    if (r) return r
  }
  if (params.drill && drillById(params.drill)) return mountDrill(root, drillById(params.drill))
  return mountList(root)
}

function totalStars() {
  const r = store.profile.drills || {}
  return DRILLS.reduce((a, d) => a + ((r[d.id] && r[d.id].stars) || 0), 0)
}

function goalLine(d) {
  if (d.goal === 'hold') return `${GOAL_TEXT.hold} durante ${d.maxMoves} jugadas.`
  return `${GOAL_TEXT[d.goal]}. Tres estrellas en ${d.stars[0]} jugadas o menos, dos en ${d.stars[1]}; máximo ${d.maxMoves}.`
}

// ------------------------------------------------------------------ list ----
function mountList(root) {
  const view = h('div.view')
  root.appendChild(view)
  const got = totalStars()
  const max = DRILLS.length * 3
  view.appendChild(
    h(
      'div.view-head',
      h(
        'div',
        h('h1', 'Prácticas'),
        h(
          'p',
          'Posiciones para jugar contra Stockfish con un objetivo concreto, como los ejercicios que pone un profesor. El motor se defiende al máximo: repite cada una hasta conseguir las tres estrellas. La técnica se aprende con las manos, no solo leyendo.',
        ),
      ),
      h('div.stat', h('span.v.num', `${got}/${max}`), h('span.k', 'estrellas')),
    ),
  )
  view.appendChild(h('div', { style: { maxWidth: '420px', marginBottom: '18px' } }, progressBar((got / max) * 100)))
  // board vision (coordinates)
  const vis = store.profile.vision || {}
  const vsec = h('section.step')
  vsec.appendChild(h('div.step-head', h('div', h('h3', 'Visión del tablero'), h('p.muted', 'Para calcular hay que «ver» el tablero sin pensar: encuentra casillas a toda velocidad. Es el entrenamiento de coordenadas de toda la vida.'))))
  vsec.appendChild(
    h(
      'div.drill-grid',
      h(
        'button.drill-card',
        { type: 'button', on: { click: () => app.navigate('practice', { vision: 'w' }) } },
        miniBoard('8/8/8/8/8/8/8/8 w - - 0 1'),
        h('span.drill-txt', h('strong', 'Coordenadas con blancas'), h('span.muted', '30 segundos: pulsa la casilla que te digo.'), h('span.drill-meta', h('span.faint', `Récord: ${vis.w || 0} aciertos`))),
      ),
      h(
        'button.drill-card',
        { type: 'button', on: { click: () => app.navigate('practice', { vision: 'b' }) } },
        miniBoard('8/8/8/8/8/8/8/8 w - - 0 1', 'b'),
        h('span.drill-txt', h('strong', 'Coordenadas con negras'), h('span.muted', 'Lo mismo, con el tablero girado.'), h('span.drill-meta', h('span.faint', `Récord: ${vis.b || 0} aciertos`))),
      ),
    ),
  )
  view.appendChild(vsec)
  // exercises from Heisman's Everyone's 2nd Chess Book (cap. 2)
  view.appendChild(bookSection())
  const res = store.profile.drills || {}
  for (const g of DRILL_GROUPS) {
    const ds = DRILLS.filter((d) => d.group === g.id)
    if (!ds.length) continue
    const sec = h('section.step')
    const gs = ds.reduce((a, d) => a + ((res[d.id] && res[d.id].stars) || 0), 0)
    sec.appendChild(h('div.step-head', h('div', h('h3', g.title), h('p.muted', g.desc)), h('span.chip.num', `${gs}/${ds.length * 3} ★`)))
    const grid = h('div.drill-grid')
    for (const d of ds) {
      const r = res[d.id]
      const color = d.fen.split(' ')[1]
      grid.appendChild(
        h(
          'button.drill-card' + (r && r.stars === 3 ? '.done' : ''),
          { type: 'button', on: { click: () => app.navigate('practice', { drill: d.id }) } },
          miniBoard(d.fen, color),
          h(
            'span.drill-txt',
            h('strong', d.title),
            h('span.muted', `${color === 'w' ? 'Blancas' : 'Negras'} · ${GOAL_TEXT[d.goal]}`),
            h('span.drill-meta', starsNode((r && r.stars) || 0), h('span.faint', `${LEVEL_TXT[d.level]}${r && r.best ? ` · mejor: ${r.best} jug.` : ''}`)),
          ),
        ),
      )
    }
    sec.appendChild(grid)
    view.appendChild(sec)
  }
  return { unmount() {} }
}

// ----------------------------------------------------------------- drill ----
function mountDrill(root, d) {
  const view = h('div.view')
  root.appendChild(view)
  const color = d.fen.split(' ')[1]
  const headStars = h('div.drill-head-stars', starsNode(((store.profile.drills || {})[d.id] || {}).stars || 0))
  view.appendChild(
    h(
      'div.lesson-head',
      h('button.btn.btn-ghost', { type: 'button', on: { click: () => app.navigate('practice', {}) } }, h('span', { html: ICONS.prev, style: { display: 'inline-flex' } }), 'Prácticas'),
      h('div.lesson-title', h('span.faint', `${DRILL_GROUPS.find((g) => g.id === d.group).title} · ${LEVEL_TXT[d.level]}`), h('strong', d.title)),
      headStars,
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
  const board = new Board(boardEl, { orientation: color, coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: s.autoQueen })
  const panel = h('div.panel.panel-grow')
  const body = h('div.panel-body.stack')
  panel.appendChild(body)
  side.appendChild(panel)

  const status = h('p.drill-status.num')
  const feedback = h('div')
  const acts = h('div.btn-row')
  const lesson = d.lesson ? lessonById(d.lesson) : null
  body.append(
    h('div.coach', coachAvatar(), h('div.coach-say', h('h4', color === 'w' ? 'Juegas con blancas' : 'Juegas con negras'), mdToDom(d.intro))),
    h('p.drill-goal', h('strong', 'Objetivo: '), goalLine(d)),
    status,
    feedback,
    acts,
  )
  if (d.tips && d.tips.length) {
    body.appendChild(h('details.drill-tips', h('summary', 'Consejos'), h('ul', ...d.tips.map((t) => h('li', t)))))
  }
  if (lesson) body.appendChild(h('p.faint.small', 'Relacionada: ', h('a', { href: '#lessons', on: { click: (e) => (e.preventDefault(), app.navigate('lessons', { lesson: lesson.id })) } }, `lección «${lesson.title}»`)))

  debugHook('drillPage', { id: d.id, goal: d.goal, fen: d.fen })
  let hintsUsed = 0
  const hintBtn = () =>
    btn(
      'Pista',
      () => {
        hintsUsed++
        game.hint()
      },
      { icon: 'hint', cls: 'btn-sm' },
    )
  const restartBtn = (primary = false) =>
    btn(
      'Repetir',
      () => {
        hintsUsed = 0
        clear(feedback)
        clear(acts).append(hintBtn(), restartBtn())
        game.restart()
      },
      { icon: 'retry', cls: primary ? '' : 'btn-sm', primary },
    )
  const game = engineGame({
    board,
    fen: d.fen,
    goal: d.goal,
    maxMoves: d.maxMoves,
    onChange: (st) => {
      if (st.over) return
      status.textContent = st.thinking ? 'El motor está pensando…' : d.goal === 'hold' ? `Llevas ${st.userMoves} de ${d.maxMoves} jugadas.` : `Jugadas: ${st.userMoves} · tres estrellas hasta ${d.stars[0]}`
    },
    onEnd: ({ ok, msg, userMoves }) => {
      // a hint costs one star (never below one)
      const raw = drillStars(d, ok, userMoves)
      const stars = ok ? Math.max(1, raw - (hintsUsed ? 1 : 0)) : 0
      const prev = (store.profile.drills || {})[d.id] || {}
      store.mutate((p) => {
        p.drills = p.drills || {}
        const r = p.drills[d.id] || { stars: 0, tries: 0 }
        r.tries = (r.tries || 0) + 1
        r.last = Date.now()
        if (ok) {
          r.stars = Math.max(r.stars || 0, stars)
          if (d.goal !== 'hold') r.best = r.best ? Math.min(r.best, userMoves) : userMoves
          r.done = true
        }
        p.drills[d.id] = r
      })
      store.activity && store.activity('practice')
      status.textContent = ''
      clear(headStars).appendChild(starsNode(((store.profile.drills || {})[d.id] || {}).stars || 0))
      const box = h('div.drill-result.' + (ok ? 'ok' : 'ko'), starsNode(stars), h('p.' + (ok ? 'good-txt' : 'bad-txt'), msg))
      if (ok && hintsUsed) box.appendChild(h('p.faint.small', 'Has usado pistas: una estrella menos.'))
      if (ok && stars < 3 && d.goal !== 'hold') box.appendChild(h('p.muted', `Para tres estrellas, consíguelo en ${d.stars[0]} jugadas o menos y sin pistas.`))
      if (ok && stars > (prev.stars || 0) && prev.stars) box.appendChild(h('p.muted', '¡Has mejorado tu marca!'))
      clear(feedback).appendChild(box)
      const idx = DRILLS.findIndex((x) => x.id === d.id)
      const next = DRILLS[idx + 1]
      clear(acts).append(
        restartBtn(!ok),
        next ? btn('Siguiente práctica', () => app.navigate('practice', { drill: next.id }), { icon: 'next', primary: ok }) : null,
        btn('Todas las prácticas', () => app.navigate('practice', {}), { cls: 'btn-sm btn-ghost' }),
      )
    },
  })
  acts.append(hintBtn(), restartBtn())
  return {
    unmount() {
      game.destroy()
    },
  }
}

// ---------------------------------------------------------------- vision ----
function mountVision(root, side) {
  const view = h('div.view')
  root.appendChild(view)
  const orient = side === 'b' ? 'b' : 'w'
  view.appendChild(
    h(
      'div.lesson-head',
      h('button.btn.btn-ghost', { type: 'button', on: { click: () => app.navigate('practice', {}) } }, h('span', { html: ICONS.prev, style: { display: 'inline-flex' } }), 'Prácticas'),
      h('div.lesson-title', h('span.faint', 'Visión del tablero'), h('strong', orient === 'w' ? 'Coordenadas con blancas' : 'Coordenadas con negras')),
      h('div'),
    ),
  )
  const stage = h('div.stage.lesson-stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.appendChild(boardEl)
  col.appendChild(stack)
  const side2 = h('div.side.lesson-side')
  stage.append(col, side2)
  view.appendChild(stage)
  const board = new Board(boardEl, { orientation: orient, coords: false, interactive: false })
  board.setPosition('8/8/8/8/8/8/8/8 w - - 0 1', { animate: false })
  const target = h('div.vision-target.num', '—')
  const scoreEl = h('div.stat', h('span.v.num', '0'), h('span.k', 'aciertos'))
  const bar = progressBar(100)
  const acts = h('div.btn-row')
  // the target and the controls sit above the board, so they stay visible on phones
  const hud = h('div.vision-hud', target, h('div.vision-meta', scoreEl, h('span.faint', `Récord: ${(store.profile.vision || {})[orient] || 0}`), acts), bar)
  stack.insertBefore(hud, boardEl)
  const note = h('p.muted', 'Pulsa «Empezar» y toca en el tablero la casilla que aparezca arriba. Las coordenadas están ocultas: ese es el reto.')
  const panel = h('div.panel.panel-grow')
  const body = h('div.panel-body.stack')
  body.append(h('h4', 'Cómo se juega'), note, h('p.faint.small', 'Consejo: piensa en columnas (a-h) y filas (1-8) por separado. Con negras, la columna a queda a tu derecha.'))
  panel.appendChild(body)
  side2.appendChild(panel)
  const FILES = 'abcdefgh'
  let running = false
  let score = 0
  let wrong = 0
  let cur = null
  let t0 = 0
  let timer = null
  const DUR = 30000
  function pick() {
    let sq
    do sq = FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8))
    while (sq === cur)
    cur = sq
    target.textContent = sq
  }
  function start() {
    running = true
    score = 0
    wrong = 0
    scoreEl.querySelector('.v').textContent = '0'
    note.textContent = 'Rápido, pero sin precipitarte: los fallos no restan, solo te hacen perder tiempo.'
    clear(acts)
    t0 = Date.now()
    pick()
    timer = setInterval(() => {
      const left = Math.max(0, DUR - (Date.now() - t0))
      bar.set((left / DUR) * 100)
      if (!left) stop()
    }, 100)
  }
  function stop() {
    running = false
    clearInterval(timer)
    target.textContent = '¡Tiempo!'
    board.setHighlights([])
    const prev = (store.profile.vision || {})[orient] || 0
    store.mutate((p) => {
      p.vision = p.vision || {}
      p.vision[orient] = Math.max(p.vision[orient] || 0, score)
    })
    store.activity('practice')
    note.textContent = `${score} aciertos y ${wrong} fallos en 30 segundos. ${score > prev ? '¡Nuevo récord!' : `Tu récord es ${prev}.`} Unos minutos al día bastan para notar la mejora.`
    clear(acts).append(btn('Otra vez', start, { primary: true, icon: 'retry' }), btn(orient === 'w' ? 'Con negras' : 'Con blancas', () => app.navigate('practice', { vision: orient === 'w' ? 'b' : 'w' }), { cls: 'btn-sm' }))
  }
  const onDown = (e) => {
    if (!running) return
    const sq = board.pointToSq(e.clientX, e.clientY)
    if (!sq) return
    const ok = sq === cur
    board.setHighlights([{ sq, color: ok ? 'rgba(95,158,59,.6)' : 'rgba(207,61,61,.55)' }])
    if (ok) {
      score++
      scoreEl.querySelector('.v').textContent = String(score)
      pick()
    } else wrong++
  }
  boardEl.addEventListener('pointerdown', onDown)
  acts.appendChild(btn('Empezar', start, { primary: true, icon: 'play' }))
  debugHook('visionPage', { orient, get target() { return cur } })
  return {
    unmount() {
      clearInterval(timer)
      boardEl.removeEventListener('pointerdown', onDown)
    },
  }
}
