// Openings: a principled repertoire with explanations, a line trainer with
// spaced repetition, practice against a bot, an explorer of named openings
// and classic traps.
import { h, clear, debugHook } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { Board } from '../ui/board.js'
import { REPERTOIRE, TRAPS, GUIDES } from '../content/repertoire.js'
import { loadOpenings, explorerNext, lineAt, nameForKeys, searchLines } from '../core/openings.js'
import { Chess, uciToMove, posKey } from '../core/chess.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { coachAvatar, btn, tabs, sanNode, coachText, iconBtn, toast, seg, miniBoard, modal, progressBar } from '../ui/components.js'
import { ICONS } from '../ui/icons.js'
import { COURSES, lessonById, nextCourseLesson } from '../content/lessons.js'
import { mountPlayer } from './lessons.js'
import { GameSession } from '../logic/session.js'
import { recommendedBot } from './play.js'

const SRS_DAYS = [1, 3, 7, 14, 30, 60]

export function mount(root, params = {}) {
  // lessons of an opening course play here, so the menu keeps «Aperturas» selected
  const lesson = params.lesson ? lessonById(params.lesson) : null
  if (lesson && lesson.course) return mountPlayer(root, lesson)
  const view = h('div.view')
  root.appendChild(view)
  let tab = params.tab || 'rep'
  view.appendChild(
    h(
      'div.view-head',
      h('div', h('h1', 'Aperturas'), h('p', 'Primero los principios, después las líneas. Aquí tienes un repertorio sencillo y sólido para empezar, con sus ideas explicadas, y un entrenador para memorizarlo sin esfuerzo.')),
    ),
  )
  const area = h('div')
  view.appendChild(
    tabs(
      [
        ['rep', 'Mi repertorio'],
        ['cursos', 'Cursos'],
        ['explorer', 'Explorador'],
        ['traps', 'Trampas'],
      ],
      tab,
      (k) => {
        tab = k
        render()
      },
    ),
  )
  view.appendChild(area)
  let cleanup = null
  function render() {
    if (cleanup) cleanup()
    cleanup = null
    clear(area)
    area.style.marginTop = '16px'
    const r = tab === 'rep' ? repertoireList(area) : tab === 'cursos' ? coursesList(area) : tab === 'explorer' ? explorer(area) : trapsList(area)
    cleanup = r && r.cleanup
  }
  if (params.line) {
    const l = REPERTOIRE.find((x) => x.id === params.line)
    if (l) {
      clear(area)
      const r = lineStudy(area, l, params.trainer ? 'train' : 'view')
      cleanup = r && r.cleanup
    } else render()
  } else render()
  return { unmount: () => cleanup && cleanup() }
}

function lineState(id) {
  return store.profile.repertoire[id] || null
}

// side filter of the repertoire list ('all' | 'w' | 'b'); kept while the app is open
let sideFilter = 'all'

const groupId = (g) => 'grp-' + g.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const guideFor = (group) => GUIDES.find((g) => g.group === group) || null
const guideLines = (g) => REPERTOIRE.filter((l) => l.group === g.group)
const courseFor = (g) => COURSES.find((c) => c.guide === g.id) || null
const courseDone = (c) => c.lessons.filter((l) => store.profile.lessons[l.id] && store.profile.lessons[l.id].done).length

/** Final position of the guide's model line (shows the typical set-up). */
function guideFen(g) {
  const l = REPERTOIRE.find((x) => x.id === g.model) || guideLines(g)[0]
  const c = new Chess()
  for (const san of l.moves) c.move(san)
  return c.fen()
}

function guideCard(g, onLines) {
  const lines = guideLines(g)
  const trained = lines.filter((l) => lineState(l.id)).length
  const course = courseFor(g)
  return h(
    'div.card.guide-card',
    h('button.guide-board', { type: 'button', title: 'Leer la guía', on: { click: () => guideModal(g) } }, miniBoard(guideFen(g), g.side)),
    h(
      'div.guide-txt',
      h('span.chip', g.side === 'w' ? 'Con blancas' : 'Con negras'),
      h('strong', g.name),
      h('p.muted', coachText(g.tagline)),
      h('span.faint', `${lines.length} líneas · ${trained ? `${trained} entrenadas` : 'sin empezar'}`),
      h(
        'div.btn-row',
        btn('Leer la guía', () => guideModal(g), { icon: 'book', cls: 'btn-sm', primary: !trained }),
        btn('Ver las líneas', () => onLines(g), { cls: 'btn-sm' }),
        course ? btn('Curso', () => app.navigate('openings', { tab: 'cursos' }), { icon: 'lessons', cls: 'btn-sm', title: course.title }) : null,
      ),
    ),
  )
}

/** The opening explained like a teacher would: set-up, plans, typical mistakes. */
export function guideModal(g) {
  const lines = guideLines(g)
  const body = h('div.stack.guide')
  body.appendChild(h('div.guide-head', h('div.guide-mini', miniBoard(guideFen(g), g.side)), h('div.stack', h('p', coachText(g.summary)), h('p.faint', 'El tablero muestra la posición típica al final de la línea principal.'))))
  for (const sec of g.sections) {
    body.appendChild(h('h4', sec.title))
    body.appendChild(h('ul.guide-list', ...sec.items.map((t) => h('li', coachText(t)))))
  }
  const course = courseFor(g)
  if (course) {
    const nl = nextCourseLesson(course)
    body.appendChild(h('h4', 'Las ideas, paso a paso'))
    body.appendChild(
      h(
        'div.course-cta',
        h('p', `El curso de esta apertura lo explica con tableros y ejercicios: ${course.lessons.length} lecciones (llevas ${courseDone(course)}).`),
        btn(nl ? `Abrir: ${nl.title}` : 'Ver el curso', () => {
          if (m) m.close()
          app.navigate('openings', nl ? { lesson: nl.id } : { tab: 'cursos' })
        }, { icon: 'lessons', cls: 'btn-sm' }),
      ),
    )
  }
  body.appendChild(h('h4', 'Las líneas, en el orden en que te conviene estudiarlas'))
  const list = h('div.stack', { style: { gap: '4px' } })
  lines.forEach((l, k) => {
    const st = lineState(l.id)
    if (l.sub && (k === 0 || lines[k - 1].sub !== l.sub)) list.appendChild(h('h5.sub-title', coachText(l.sub)))
    list.appendChild(
      h(
        'button.km',
        {
          type: 'button',
          on: {
            click: () => {
              if (m) m.close()
              app.navigate('openings', { line: l.id })
            },
          },
        },
        h('span.chip.num', String(k + 1)),
        h('span', coachText(l.name)),
        h('span.faint', st ? `Nivel ${st.box}` : 'Nueva'),
      ),
    )
  })
  body.appendChild(list)
  const m = modal({
    title: g.name,
    wide: true,
    body,
    actions: [{ label: 'Cerrar' }, { label: 'Empezar por la primera línea', primary: true, onClick: () => app.navigate('openings', { line: lines[0].id }) }],
  })
  return m
}

function repertoireList(area) {
  const now = Date.now()
  const due = REPERTOIRE.filter((l) => lineState(l.id) && lineState(l.id).due <= now)
  if (due.length) {
    area.appendChild(
      h(
        'div.card.spread',
        { style: { marginBottom: '14px' } },
        h('div', h('strong', `Tienes ${due.length} ${due.length === 1 ? 'línea' : 'líneas'} para repasar hoy`), h('p.muted', 'El repaso espaciado fija las líneas en la memoria a largo plazo.')),
        btn('Repasar', () => app.navigate('openings', { line: due[0].id, trainer: true }), { primary: true, icon: 'repeat' }),
      ),
    )
  }
  // the openings with a full guide, first
  const groupsEl = h('div')
  const showLines = (g) => {
    if (sideFilter !== 'all' && sideFilter !== g.side) {
      sideFilter = 'all'
      filter.querySelector('[data-v="all"]').click()
    }
    const el = groupsEl.querySelector('#' + groupId(g.group))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  if (GUIDES.length) {
    area.appendChild(h('h3.section-title', 'Aperturas para aprender a fondo'))
    area.appendChild(h('p.muted.guide-intro', 'Cada una tiene una guía con la formación, los planes y los errores típicos, y varias líneas para estudiar y entrenar.'))
    area.appendChild(h('div.guide-row', ...GUIDES.map((g) => guideCard(g, showLines))))
  }
  const filter = seg(
    [
      ['all', 'Todas'],
      ['w', 'Con blancas'],
      ['b', 'Con negras'],
    ],
    sideFilter,
    (v) => {
      sideFilter = v
      renderGroups()
    },
  )
  area.appendChild(h('div.spread.rep-filter', h('h3.section-title', 'Todo el repertorio'), filter))
  area.appendChild(groupsEl)
  renderGroups()

  function renderGroups() {
    clear(groupsEl)
    const groups = [...new Set(REPERTOIRE.filter((l) => sideFilter === 'all' || l.side === sideFilter).map((l) => l.group))]
    for (const g of groups) renderGroup(g)
  }

  function renderGroup(g) {
    const guide = guideFor(g)
    groupsEl.appendChild(
      h('div.spread.group-head', { id: groupId(g) }, h('h3.section-title', g), guide ? btn('Guía', () => guideModal(guide), { icon: 'book', cls: 'btn-sm btn-ghost' }) : null),
    )
    // lines may be split into subgroups (`sub`, e.g. by Black's first reply)
    let grid = null
    let sub
    for (const l of REPERTOIRE.filter((x) => x.group === g)) {
      if (!grid || l.sub !== sub) {
        sub = l.sub
        if (sub) groupsEl.appendChild(h('h4.sub-title', coachText(sub)))
        grid = h('div.grid.grid-2')
        groupsEl.appendChild(grid)
      }
      const st = lineState(l.id)
      grid.appendChild(
        h(
          'div.card.stack.rep-card',
          h('div.spread', h('strong', coachText(l.name)), st ? h('span.chip' + (st.due <= now ? '.pill-warn' : '.pill-ok'), st.due <= now ? 'Repasar' : `Nivel ${st.box}`) : h('span.chip', 'Nueva')),
          h('p.muted', coachText(l.idea)),
          h('p.rep-moves', movesText(l.moves)),
          h(
            'div.btn-row',
            btn('Estudiar', () => app.navigate('openings', { line: l.id }), { icon: 'book', cls: 'btn-sm' }),
            btn('Entrenar', () => app.navigate('openings', { line: l.id, trainer: true }), { icon: 'repeat', cls: 'btn-sm', primary: !!st && st.due <= now }),
            btn('Practicar contra un bot', () => practice(l), { icon: 'play', cls: 'btn-sm' }),
          ),
        ),
      )
    }
  }
}

function movesText(moves) {
  const frag = document.createDocumentFragment()
  moves.forEach((san, i) => {
    if (i % 2 === 0) frag.appendChild(h('span.faint.num', `${i / 2 + 1}.`))
    frag.appendChild(sanNode(san, i % 2 === 0 ? 'w' : 'b'))
    frag.appendChild(document.createTextNode(' '))
  })
  return frag
}

function practice(l) {
  const c = new Chess()
  const line = []
  for (const san of l.moves) {
    const m = c.move(san)
    line.push(m.from + m.to + (m.promotion || ''))
  }
  const bot = recommendedBot()
  const s = new GameSession({ bot, userColor: l.side, tc: null, training: true, practice: { line, name: l.name } })
  app.session = s
  toast(`${bot.name} seguirá la línea mientras tú también la sigas.`)
  app.navigate('play', {})
}

function boardStage(area) {
  const stage = h('div.stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.appendChild(boardEl)
  col.appendChild(stack)
  const side = h('div.side')
  stage.append(col, side)
  area.appendChild(stage)
  const s = store.profile.settings
  const board = new Board(boardEl, { coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: s.autoQueen })
  const panel = h('div.panel.panel-grow')
  const body = h('div.panel-body.stack')
  panel.appendChild(body)
  side.appendChild(panel)
  return { board, body }
}

/** Study (step-through with notes) or train (play your side from memory). */
function lineStudy(area, l, mode) {
  const { board, body } = boardStage(area)
  board.setOrientation(l.side)
  const c0 = new Chess()
  const moves = []
  const fens = [c0.fen()]
  for (const san of l.moves) {
    const m = c0.move(san)
    moves.push(m)
    fens.push(c0.fen())
  }
  let i = 0
  let mistakes = 0
  let destroyed = false
  const back = btn('Repertorio', () => app.navigate('openings', {}), { icon: 'prev', cls: 'btn-ghost btn-sm' })
  const title = h('h3', coachText(l.name))
  const modeSeg = seg(
    [
      ['view', 'Estudiar'],
      ['train', 'Entrenar'],
    ],
    mode,
    (v) => {
      mode = v
      restart()
    },
  )
  const say = h('div.coach-say')
  const listEl = h('p.rep-moves')
  const acts = h('div.btn-row')
  body.append(h('div.spread', back, modeSeg), title, h('div.coach', coachAvatar(), say), listEl, acts)

  function renderList() {
    clear(listEl)
    moves.forEach((m, k) => {
      if (k % 2 === 0) listEl.appendChild(h('span.faint.num', `${k / 2 + 1}.`))
      const shown = mode === 'view' || k < i
      const el = h('button.mv-inline' + (k === i - 1 ? '.cur' : ''), { type: 'button', on: { click: () => mode === 'view' && go(k + 1) } })
      if (shown) el.appendChild(sanNode(m.san, m.color))
      else el.textContent = '…'
      listEl.appendChild(el)
      listEl.appendChild(document.createTextNode(' '))
    })
  }

  function go(k) {
    i = Math.max(0, Math.min(moves.length, k))
    const m = moves[i - 1]
    board.setPosition(fens[i], { lastMove: m ? [m.from, m.to] : null })
    if (m) moveSound(m, false)
    board.setArrows([])
    clear(say)
    say.append(h('h4', i === 0 ? 'Posición inicial' : `${Math.ceil(i / 2)}${m.color === 'w' ? '.' : '…'} `, m ? sanNode(m.san, m.color) : ''), h('p', coachText(i === 0 ? l.idea : l.notes[i - 1] || 'Jugada de la línea.')))
    renderList()
    clear(acts).append(iconBtn('prev', 'Anterior', () => go(i - 1)), iconBtn('next', 'Siguiente', () => go(i + 1)), btn('Entrenar esta línea', () => {
      mode = 'train'
      modeSeg.querySelector('[data-v="train"]').click()
    }, { icon: 'repeat', cls: 'btn-sm' }))
  }

  // ---- trainer ----
  function trainStep() {
    if (destroyed) return
    renderList()
    if (i >= moves.length) return trainDone()
    const m = moves[i]
    if (m.color !== l.side) {
      // opponent move: play it
      board.disableMoves()
      setTimeout(() => {
        if (destroyed || mode !== 'train') return
        i++
        board.setPosition(fens[i], { lastMove: [m.from, m.to] })
        moveSound(m, false)
        trainStep()
      }, 450)
      return
    }
    clear(say).append(h('h4', 'Tu turno'), h('p', i < 2 ? 'Juega la primera jugada de la línea.' : 'Juega la siguiente jugada de tu repertorio.'))
    board.enableMoves(fens[i], l.side)
    debugHook('trainerExpected', m)
  }
  board.opts.onMove = (from, to, promo) => {
    if (mode !== 'train') return
    const exp = moves[i]
    if (exp && exp.from === from && exp.to === to) {
      i++
      board.setPosition(fens[i], { lastMove: [from, to], animate: false })
      moveSound(exp, false)
      board.setArrows([])
      const note = l.notes[i - 1]
      clear(say).append(h('h4.good-txt', '¡Correcto!'), note ? h('p', coachText(note)) : null)
      setTimeout(trainStep, note ? 700 : 300)
    } else {
      mistakes++
      playSound('wrong')
      board.setPosition(fens[i], { animate: true })
      board.setArrows([{ from: exp.from, to: exp.to, color: 'best' }])
      clear(say).append(h('h4.bad-txt', 'Esa no es la jugada del repertorio'), h('p', 'La flecha verde muestra la correcta. ', l.notes[i] ? coachText(l.notes[i]) : ''))
      board.enableMoves(fens[i], l.side)
    }
  }
  function trainDone() {
    board.disableMoves()
    const ok = mistakes === 0
    store.mutate((p) => {
      const st = p.repertoire[l.id] || { box: 0, due: 0, reps: 0 }
      st.reps++
      st.box = ok ? Math.min(SRS_DAYS.length - 1, st.box + 1) : 0
      st.due = Date.now() + SRS_DAYS[st.box] * 86400000
      p.repertoire[l.id] = st
    })
    playSound(ok ? 'correct' : 'notify')
    const st = store.profile.repertoire[l.id]
    clear(say).append(h('h4', ok ? '¡Línea perfecta!' : `Línea completada con ${mistakes} ${mistakes === 1 ? 'fallo' : 'fallos'}`), h('p', `Próximo repaso dentro de ${SRS_DAYS[st.box]} ${SRS_DAYS[st.box] === 1 ? 'día' : 'días'}.`))
    const next = REPERTOIRE.find((x) => x.id !== l.id && store.profile.repertoire[x.id] && store.profile.repertoire[x.id].due <= Date.now())
    clear(acts).append(btn('Otra vez', restart, { icon: 'retry', primary: !ok }), next ? btn('Siguiente repaso', () => app.navigate('openings', { line: next.id, trainer: true }), { primary: ok, icon: 'next' }) : btn('Practicar contra un bot', () => practice(l), { icon: 'play', primary: ok }))
  }
  function restart() {
    i = 0
    mistakes = 0
    board.setPosition(fens[0], { animate: false })
    board.setArrows([])
    clear(acts)
    if (mode === 'view') go(0)
    else trainStep()
  }
  restart()
  return { cleanup: () => (destroyed = true) }
}

// ---- explorer -------------------------------------------------------------------
function explorer(area) {
  const { board, body } = boardStage(area)
  const hist = []
  let c = new Chess()
  const nameEl = h('h3')
  const pathEl = h('p.rep-moves')
  const list = h('div.stack', { style: { gap: '4px' } })
  const search = h('input.input#ex-search', { type: 'search', placeholder: 'Busca una apertura: najdorf, italiana…' })
  const results = h('div.stack', { style: { gap: '4px' } })
  body.append(search, results, nameEl, pathEl, h('div.btn-row', iconBtn('prev', 'Deshacer', () => undo()), iconBtn('first', 'Inicio', () => reset()), iconBtn('flip', 'Girar', () => board.flip()), btn('Analizar esta posición', () => app.navigate('analysis', { fen: c.fen(), moves: [...hist] }), { icon: 'analysis', cls: 'btn-sm' })), h('strong', 'Continuaciones conocidas'), list)
  let loaded = false
  loadOpenings()
    .then(() => {
      loaded = true
      render()
    })
    .catch(() => clear(list).appendChild(h('p.muted', 'No se han podido cargar las aperturas.')))
  search.addEventListener('input', () => {
    clear(results)
    const q = search.value.trim()
    if (q.length < 3 || !loaded) return
    for (const l of searchLines(q, 8)) {
      results.appendChild(h('button.km', { type: 'button', on: { click: () => {
        reset(false)
        for (const u of l.uci) {
          c.move(uciToMove(u))
          hist.push(u)
        }
        search.value = ''
        clear(results)
        render()
      } } }, h('span.chip', l.eco), h('span', l.es)))
    }
  })
  board.opts.onMove = (from, to, promo) => {
    const m = c.move({ from, to, promotion: promo })
    if (!m) return
    hist.push(m.from + m.to + (m.promotion || ''))
    moveSound(m, c.inCheck())
    render()
  }
  function keys() {
    const k = new Chess()
    const out = [posKey(k)]
    for (const u of hist) {
      k.move(uciToMove(u))
      out.push(posKey(k))
    }
    return out
  }
  function render() {
    const last = hist.length ? uciToMove(hist[hist.length - 1]) : null
    board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null })
    board.enableMoves(c.fen())
    const nm = loaded ? nameForKeys(keys()) : null
    nameEl.textContent = nm ? nm.es : hist.length ? 'Fuera de las aperturas con nombre' : 'Posición inicial'
    if (nm && nm.en !== nm.es) nameEl.title = nm.en
    clear(pathEl)
    const cc = new Chess()
    hist.forEach((u, k) => {
      const m = cc.move(uciToMove(u))
      if (k % 2 === 0) pathEl.appendChild(h('span.faint.num', `${k / 2 + 1}.`))
      pathEl.appendChild(sanNode(m.san, m.color))
      pathEl.appendChild(document.createTextNode(' '))
    })
    clear(list)
    if (!loaded) return
    const nexts = explorerNext(hist).slice(0, 14)
    if (!nexts.length) list.appendChild(h('p.muted', 'No hay más líneas con nombre desde aquí.'))
    for (const n of nexts) {
      const mm = new Chess(c.fen()).move(uciToMove(n.uci))
      if (!mm) continue
      // name after this move
      const k2 = [...keys()]
      const cc2 = new Chess(c.fen())
      cc2.move(uciToMove(n.uci))
      k2.push(posKey(cc2))
      const nm2 = nameForKeys(k2)
      list.appendChild(
        h(
          'button.km',
          {
            type: 'button',
            on: {
              click: () => {
                c.move(uciToMove(n.uci))
                hist.push(n.uci)
                moveSound(mm, false)
                render()
              },
            },
          },
          h('span.ex-move', sanNode(mm.san, mm.color)),
          h('span.muted', nm2 ? nm2.es : ''),
          h('span.chip.num', `${n.n}`),
        ),
      )
    }
  }
  function undo() {
    if (!hist.length) return
    hist.pop()
    c = new Chess()
    for (const u of hist) c.move(uciToMove(u))
    render()
  }
  function reset(r = true) {
    hist.length = 0
    c = new Chess()
    if (r) render()
  }
  render()
}

// ---- traps ------------------------------------------------------------------------
/** Opening courses: interactive lessons about the ideas of an opening. */
function coursesList(area) {
  const p = store.profile
  for (const c of COURSES) {
    const done = courseDone(c)
    const nl = nextCourseLesson(c)
    const g = GUIDES.find((x) => x.id === c.guide)
    area.appendChild(h('div.spread.group-head', h('h3.section-title', c.title), g ? btn('Guía', () => guideModal(g), { icon: 'book', cls: 'btn-sm btn-ghost' }) : null))
    area.appendChild(h('p.muted.course-desc', c.desc))
    area.appendChild(
      h(
        'div.course-progress',
        h('div.course-bar', progressBar((done / c.lessons.length) * 100)),
        h('span.faint', `${done} de ${c.lessons.length} lecciones`),
        nl ? btn(done ? `Continuar: ${nl.title}` : 'Empezar el curso', () => app.navigate('openings', { lesson: nl.id }), { primary: true, icon: 'play', cls: 'btn-sm' }) : null,
      ),
    )
    const grid = h('div.lesson-grid', { dataset: { course: c.id } })
    c.lessons.forEach((l, i) => {
      const st = p.lessons[l.id]
      const isNext = nl && nl.id === l.id
      grid.appendChild(
        h(
          'button.lesson-card' + (st && st.done ? '.done' : '') + (isNext ? '.next' : ''),
          { type: 'button', on: { click: () => app.navigate('openings', { lesson: l.id }) } },
          h('span.lesson-num.num', String(i + 1)),
          h('span.lesson-txt', h('strong', l.title), h('span.muted', `${l.minutes} min${st && st.done ? ' · completada' : ''}${st && st.score != null ? ` · ${st.score} %` : ''}`)),
          h('span.lesson-state', { html: st && st.done ? ICONS.check : isNext ? ICONS.play : '' }),
        ),
      )
    })
    area.appendChild(grid)
  }
}

function trapsList(area) {
  // traps of a studied opening carry `group`; the classic ones go first
  const groups = [...new Set(TRAPS.map((t) => t.group || ''))]
  let grid = null
  for (const t of [...TRAPS].sort((a, b) => groups.indexOf(a.group || '') - groups.indexOf(b.group || ''))) {
    if (!grid || (t.group || '') !== (grid.dataset.group || '')) {
      if (groups.length > 1) area.appendChild(h('h3.section-title', t.group ? `Trampas del ${t.group}` : 'Trampas clásicas'))
      grid = h('div.grid.grid-2', { dataset: { group: t.group || '' } })
      area.appendChild(grid)
    }
    grid.appendChild(
      h(
        'div.card.stack',
        h('strong', t.name),
        h('p.muted', coachText(t.lesson)),
        h('p.rep-moves', movesText(t.moves)),
        btn('Ver la trampa', () => {
          clear(area)
          trapView(area, t)
        }, { icon: 'play', cls: 'btn-sm' }),
      ),
    )
  }
}

function trapView(area, t) {
  const { board, body } = boardStage(area)
  const c = new Chess()
  const moves = []
  const fens = [c.fen()]
  for (const san of t.moves) {
    const m = c.move(san)
    moves.push(m)
    fens.push(c.fen())
  }
  let i = 0
  const say = h('div.coach-say')
  body.append(btn('Todas las trampas', () => app.navigate('openings', { tab: 'traps' }), { icon: 'prev', cls: 'btn-ghost btn-sm' }), h('h3', t.name), h('div.coach', coachAvatar(), say), h('div.btn-row', iconBtn('prev', 'Anterior', () => go(i - 1)), iconBtn('next', 'Siguiente', () => go(i + 1))))
  function go(k) {
    i = Math.max(0, Math.min(moves.length, k))
    const m = moves[i - 1]
    board.setPosition(fens[i], { lastMove: m ? [m.from, m.to] : null })
    if (m) moveSound(m, new Chess(fens[i]).inCheck())
    clear(say).append(
      h('h4', i === 0 ? 'Posición inicial' : '', m ? [h('span.num.faint', `${Math.ceil(i / 2)}${m.color === 'w' ? '.' : '…'} `), sanNode(m.san, m.color)] : ''),
      h('p', i === 0 ? 'Avanza con las flechas.' : coachText(t.notes[i - 1] || '')),
      i === moves.length ? h('p.coach-tip', coachText(t.lesson)) : null,
    )
  }
  board.opts.interactive = false
  go(0)
}
