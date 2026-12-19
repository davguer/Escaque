// Lessons: the six-step path and the lesson player.
import { h, clear, mdToDom, debugHook } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { engines } from '../core/engine.js'
import { Board } from '../ui/board.js'
import { PuzzleRunner, loadPuzzles, pickPuzzles, THEME_ES } from '../ui/puzzle.js'
import { STEPS, LESSONS, lessonById, nextLesson, lessonsDone, courseById, nextCourseLesson } from '../content/lessons.js'
import { Chess, uciToMove, pvToSan, safeChess } from '../core/chess.js'
import { evalPosition } from '../logic/analyze.js'
import { toWhite } from '../core/uci.js'
import { fmtScore } from '../logic/classify.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { coachAvatar, btn, progressBar, toast, sanNode, coachText, iconBtn } from '../ui/components.js'
import { ICONS } from '../ui/icons.js'
import { aiEnabled, chatPanel, glossaryModal } from './coach.js'
import { modal } from '../ui/components.js'
import { engineGame } from '../logic/vsengine.js'

export function mount(root, params = {}) {
  if (params.lesson && lessonById(params.lesson)) return mountPlayer(root, lessonById(params.lesson))
  return mountPath(root)
}

// ------------------------------------------------------------------ path ----
function mountPath(root) {
  const view = h('div.view')
  root.appendChild(view)
  const p = store.profile
  const done = lessonsDone(p)
  const nl = nextLesson()
  view.appendChild(
    h(
      'div.view-head',
      h('div', h('h1', 'Lecciones'), h('p', `Un temario en seis pasos, de las reglas a la táctica avanzada. Cada lección combina explicación y ejercicios comprobados con Stockfish. Llevas ${done} de ${LESSONS.length}.`)),
      h('div.btn-row', btn('Glosario', () => glossaryModal(), { icon: 'book' }), nl ? btn(`Continuar: ${nl.title}`, () => app.navigate('lessons', { lesson: nl.id }), { primary: true, icon: 'play' }) : null),
    ),
  )
  view.appendChild(h('div', { style: { maxWidth: '420px', marginBottom: '18px' } }, progressBar((done / LESSONS.length) * 100)))
  for (const st of STEPS) {
    const ls = LESSONS.filter((l) => l.step === st.n)
    const dn = ls.filter((l) => p.lessons[l.id] && p.lessons[l.id].done).length
    const sec = h('section.step')
    sec.appendChild(h('div.step-head', h('div', h('h3', st.title), h('p.muted', st.desc)), h('span.chip.num', `${dn}/${ls.length}`)))
    const grid = h('div.lesson-grid')
    ls.forEach((l, i) => {
      const st2 = p.lessons[l.id]
      const isNext = nl && nl.id === l.id
      grid.appendChild(
        h(
          'button.lesson-card' + (st2 && st2.done && (!l.exam || st2.passed) ? '.done' : '') + (isNext ? '.next' : '') + (l.exam ? '.exam' : ''),
          { type: 'button', on: { click: () => app.navigate('lessons', { lesson: l.id }) } },
          h('span.lesson-num.num', l.exam ? h('span', { html: ICONS.trophy, style: { display: 'inline-flex', width: '16px', height: '16px' } }) : String(i + 1)),
          h(
            'span.lesson-txt',
            h('strong', l.title),
            h('span.muted', l.exam ? `Examen · ${l.minutes} min${st2 && st2.done ? (st2.passed ? ' · superado' : ' · no superado') : ''}${st2 && st2.score != null ? ` · ${st2.score} %` : ''}` : `${l.minutes} min${st2 && st2.done ? ' · completada' : ''}${st2 && st2.score != null ? ` · ${st2.score} %` : ''}`),
          ),
          h('span.lesson-state', { html: st2 && st2.done && (!l.exam || st2.passed) ? ICONS.check : isNext ? ICONS.play : '' }),
        ),
      )
    })
    sec.appendChild(grid)
    view.appendChild(sec)
  }
  return { unmount() {} }
}

// ---------------------------------------------------------------- player ----
// Course lessons (`lesson.course`) open from Aperturas and go back there.
const openLesson = (l) => (l.course ? app.navigate('openings', { lesson: l.id }) : app.navigate('lessons', { lesson: l.id }))

export function mountPlayer(root, lesson) {
  const course = lesson.course ? courseById(lesson.course) : null
  const back = () => (course ? app.navigate('openings', { tab: 'cursos' }) : app.navigate('lessons', {}))
  const view = h('div.view')
  root.appendChild(view)
  let destroyed = false
  const pages = []
  let idx = 0
  let exercises = 0
  let firstTry = 0
  let cleanup = null

  const head = h('div.lesson-head')
  const bar = progressBar(0)
  head.append(
    h('button.btn.btn-ghost', { type: 'button', on: { click: back } }, h('span', { html: ICONS.prev, style: { display: 'inline-flex' } }), course ? 'Cursos' : 'Lecciones'),
    h('div.lesson-title', h('span.faint', course ? course.title : STEP_NAME(lesson.step)), h('strong', lesson.title)),
    h('div.lesson-bar', bar),
  )
  view.appendChild(head)
  const body = h('div.lesson-body')
  view.appendChild(body)

  ;(async () => {
    const needsPuzzles = lesson.blocks.some((b) => b.t === 'lichess' || (b.t === 'candidates' && b.from))
    if (needsPuzzles) {
      body.appendChild(h('div.empty', h('span.spinner'), ' Preparando ejercicios…'))
      try {
        await loadPuzzles()
      } catch (e) {
        toast('No se han podido cargar los problemas.')
      }
      if (destroyed) return
    }
    // exams draw different problems on every attempt
    const seedBase = lesson.exam ? `${lesson.id}:${Date.now()}` : lesson.id
    for (const b of lesson.blocks) {
      if (b.t === 'lichess') {
        const list = pickPuzzles({ theme: b.theme, min: b.min, max: b.max, count: b.count, seed: seedBase })
        list.forEach((pz, i) => pages.push({ t: 'lpuzzle', pz, prompt: b.prompt, n: i + 1, of: list.length, theme: b.theme }))
      } else if (b.t === 'candidates' && b.from) {
        const list = pickPuzzles({ theme: b.from.theme, min: b.from.min, max: b.from.max, count: 1, seed: lesson.id + pages.length })
        if (list[0]) {
          const c = new Chess(list[0].fen)
          c.move(uciToMove(list[0].moves[0]))
          pages.push({ ...b, fen: c.fen() })
        }
      } else pages.push(b)
    }
    if (lesson.exam) {
      // mixed order and no theme names: like the «Mix» workbooks of the Step Method
      const intro = pages.filter((x) => x.t !== 'lpuzzle')
      const pz = pages.filter((x) => x.t === 'lpuzzle')
      for (let k = pz.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1))
        ;[pz[k], pz[j]] = [pz[j], pz[k]]
      }
      pz.forEach((x, k) => Object.assign(x, { n: k + 1, of: pz.length, prompt: 'Encuentra la mejor jugada.', theme: null }))
      pages.length = 0
      pages.push(...intro, ...pz)
    }
    show(0)
  })()

  function show(i) {
    if (cleanup) {
      cleanup()
      cleanup = null
    }
    idx = i
    bar.set((i / pages.length) * 100)
    clear(body)
    if (i >= pages.length) return finish()
    const page = pages[i]
    debugHook('lessonPage', page)
    const next = () => show(i + 1)
    const r = RENDER[page.t](body, page, {
      next,
      exercise: (ok) => {
        exercises++
        if (ok) firstTry++
      },
      lesson,
    })
    cleanup = r && r.cleanup
  }

  function finish() {
    bar.set(100)
    const score = exercises ? Math.round((firstTry / exercises) * 100) : 100
    const passed = score >= 70
    store.mutate((p) => {
      const prev = p.lessons[lesson.id] || {}
      p.lessons[lesson.id] = { done: true, score: Math.max(prev.score || 0, score), ts: Date.now(), ...(lesson.exam ? { passed: !!prev.passed || passed } : {}) }
    })
    store.activity('lesson')
    playSound('correct')
    const nl = course ? nextCourseLesson(course, lesson.id) : nextLesson()
    body.appendChild(
      h(
        'div.lesson-end.card',
        h(
          'div.coach',
          coachAvatar(),
          h(
            'div.coach-say',
            h('h3', lesson.exam ? (passed ? '¡Examen superado!' : 'Examen no superado… todavía') : '¡Lección completada!'),
            h(
              'p',
              lesson.exam
                ? `Has resuelto ${firstTry} de ${exercises} problemas al primer intento (${score} %). ${passed ? 'Dominas lo esencial de este paso: puedes avanzar con confianza.' : 'Necesitas un 70 %. Repasa las lecciones del paso en las que dudes y vuelve a intentarlo: cada intento usa problemas distintos.'}`
                : exercises
                  ? `Has resuelto ${firstTry} de ${exercises} ejercicios al primer intento (${score} %). ${score < 70 ? 'Te recomiendo repetirla dentro de unos días: la repetición espaciada fija lo aprendido.' : 'Muy bien. Pon en práctica lo aprendido en tu próxima partida.'}`
                  : 'Repasa estas ideas en tu próxima partida.',
            ),
          ),
        ),
        h(
          'div.btn-row',
          nl ? btn(`Siguiente: ${nl.title}`, () => openLesson(nl), { primary: true, icon: 'next' }) : null,
          btn('Repetir', () => openLesson(lesson)),
          btn(course ? 'Volver al curso' : 'Volver al temario', back),
        ),
      ),
    )
  }

  return {
    unmount() {
      destroyed = true
      if (cleanup) cleanup()
    },
  }
}

const STEP_NAME = (n) => STEPS[n - 1].title

// ------------------------------------------------------------- renderers ----
function twoCol(body) {
  const stage = h('div.stage.lesson-stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  col.appendChild(stack)
  const boardEl = h('div')
  stack.appendChild(boardEl)
  const side = h('div.side.lesson-side')
  stage.append(col, side)
  body.appendChild(stage)
  return { boardEl, side, stack }
}

function newBoard(el, opts = {}) {
  const s = store.profile.settings
  return new Board(el, { coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: s.autoQueen, ...opts })
}

function sidePanel(side, ...children) {
  const panel = h('div.panel.panel-grow')
  const b = h('div.panel-body.stack', ...children)
  panel.appendChild(b)
  side.appendChild(panel)
  return b
}

function arrowsOf(list) {
  return (list || []).map(([from, to, color]) => ({ from, to, color: color || 'best' }))
}

const RENDER = {
  text(body, b, { next }) {
    body.appendChild(h('div.lesson-text.card', mdToDom(b.md), h('div.btn-row', { style: { marginTop: '16px' } }, btn('Continuar', next, { primary: true, icon: 'next' }))))
    const f = body.querySelector('button.btn-primary')
    f && f.focus()
  },

  board(body, b, { next }) {
    const { boardEl, side } = twoCol(body)
    const board = newBoard(boardEl, { interactive: false, orientation: b.orientation || 'w' })
    board.setPosition(b.fen, { animate: false })
    board.setArrows(arrowsOf(b.arrows))
    board.setCircles((b.circles || []).map((sq) => ({ sq, color: 'yellow' })))
    sidePanel(side, h('p', mdToDom(b.caption || '')), btn('Continuar', next, { primary: true, icon: 'next' }))
  },

  demo(body, b, { next }) {
    const { boardEl, side } = twoCol(body)
    const board = newBoard(boardEl, { interactive: false, orientation: b.orientation || 'w' })
    const c = new Chess(b.fen)
    const fens = [c.fen()]
    const moves = []
    for (const u of b.moves) {
      const m = c.move(uciToMove(u))
      moves.push(m)
      fens.push(c.fen())
    }
    let i = 0
    const note = h('p')
    const moveTxt = h('div.demo-move')
    const panel = sidePanel(side, h('h4', 'Demostración'), moveTxt, note)
    const ctrl = h('div.btn-row')
    const nextBtn = btn('Siguiente jugada', () => go(i + 1), { primary: true, icon: 'next' })
    ctrl.append(iconBtn('prev', 'Anterior', () => go(i - 1)), nextBtn, btn('Continuar la lección', next, { icon: 'check' }))
    panel.appendChild(ctrl)
    function go(k) {
      k = Math.max(0, Math.min(moves.length, k))
      i = k
      const m = moves[k - 1]
      board.setPosition(fens[k], { lastMove: m ? [m.from, m.to] : null })
      if (m) moveSound(m, false)
      clear(moveTxt)
      if (m) moveTxt.append(h('span.num.faint', `${Math.ceil(k / 2)}${m.color === 'w' ? '.' : '…'} `), sanNode(m.san, m.color))
      note.textContent = k === 0 ? 'Pulsa «Siguiente jugada» para avanzar.' : b.notes ? b.notes[k - 1] : ''
      nextBtn.disabled = k >= moves.length
    }
    go(0)
  },

  quiz(body, b, { next, exercise }) {
    let boardEl = null
    let side = body
    if (b.fen) {
      const t = twoCol(body)
      boardEl = t.boardEl
      side = t.side
      const board = newBoard(boardEl, { interactive: false, blindfold: !!b.blind, orientation: b.orientation || (b.fen.split(' ')[1] === 'b' && !b.whiteBottom ? 'b' : 'w') })
      board.setPosition(b.fen, { animate: false })
      board.setArrows(arrowsOf(b.arrows))
      boardEl.__lessonBoard = board
      if (b.blind) t.stack.appendChild(h('p.muted.small', 'Tablero a ciegas: las piezas aparecerán cuando aciertes.'))
    }
    const q = h('div', mdToDom(b.q))
    const qBoard = boardEl ? boardEl.__lessonBoard : null
    const revealBoard = b.reveal ? qBoard : null
    const opts = h('div.quiz-opts')
    const feedback = h('div')
    const cont = btn('Continuar', next, { primary: true, icon: 'next' })
    cont.hidden = true
    let answered = false
    b.options.forEach((o, i) => {
      const bt = h(
        'button.quiz-opt',
        {
          type: 'button',
          on: {
            click: () => {
              if (answered && opts.querySelector('.ok')) return
              const ok = i === b.answer
              if (!answered) exercise(ok)
              answered = true
              bt.classList.add(ok ? 'ok' : 'ko')
              playSound(ok ? 'correct' : 'wrong')
              clear(feedback).appendChild(h('p.' + (ok ? 'good-txt' : 'bad-txt'), ok ? '¡Correcto! ' : 'No es esa. ', b.explain || ''))
              if (ok && b.blind && qBoard) qBoard.setOption('blindfold', false)
              if (ok && b.reveal && revealBoard) {
                revealBoard.setPosition(b.reveal.fen, { animate: true })
                revealBoard.setArrows(arrowsOf(b.reveal.arrows))
                if (b.reveal.caption) feedback.appendChild(h('p.muted', mdToDom(b.reveal.caption)))
              }
              if (ok) cont.hidden = false
            },
          },
        },
        o,
      )
      opts.appendChild(bt)
    })
    const wrap = b.fen ? sidePanel(side, q, opts, feedback, cont) : h('div.card.lesson-text', q, opts, feedback, cont)
    if (!b.fen) body.appendChild(wrap)
  },

  click(body, b, { next, exercise }) {
    const { boardEl, side } = twoCol(body)
    const board = newBoard(boardEl, { interactive: false, orientation: b.orientation || 'w' })
    board.setPosition(b.fen, { animate: false })
    const feedback = h('div')
    const cont = btn('Continuar', next, { primary: true, icon: 'next' })
    cont.hidden = true
    sidePanel(side, mdToDom(b.q), feedback, cont)
    let answered = false
    let solved = false
    const onDown = (e) => {
      if (solved) return
      const sq = board.pointToSq(e.clientX, e.clientY)
      if (!sq) return
      const ok = b.answer.includes(sq)
      if (!answered) exercise(ok)
      answered = true
      board.setHighlights([{ sq, color: ok ? 'rgba(95,158,59,.6)' : 'rgba(207,61,61,.55)' }])
      playSound(ok ? 'correct' : 'wrong')
      clear(feedback).appendChild(h('p.' + (ok ? 'good-txt' : 'bad-txt'), ok ? '¡Correcto! ' + (b.explain || '') : `Esa es ${sq}. Prueba otra vez.`))
      if (ok) {
        solved = true
        cont.hidden = false
      }
    }
    boardEl.addEventListener('pointerdown', onDown)
    return { cleanup: () => boardEl.removeEventListener('pointerdown', onDown) }
  },

  stars(body, b, { next, exercise }) {
    return starsGame(body, b, next, exercise)
  },

  puzzle(body, b, ctx) {
    return puzzlePage(body, { fen: b.fen, moves: b.solution, opponentFirst: false, anyMate: b.anyMate }, b.prompt, b.explain, ctx)
  },

  lpuzzle(body, b, ctx) {
    return puzzlePage(body, b.pz, `${b.prompt} (${b.n}/${b.of})`, null, ctx, b.theme)
  },

  play(body, b, ctx) {
    return playPage(body, b, ctx)
  },

  candidates(body, b, ctx) {
    return candidatesPage(body, b, ctx)
  },
}

// ---- puzzle page --------------------------------------------------------------
function puzzlePage(body, pz, prompt, explain, { next, exercise }, theme = null) {
  const { boardEl, side } = twoCol(body)
  const board = newBoard(boardEl)
  const title = h('h4')
  const status = h('p.muted')
  const feedback = h('div')
  const acts = h('div.btn-row')
  const panel = sidePanel(side, title, h('p', prompt), status, feedback, acts)
  let counted = false
  const runner = new PuzzleRunner(board, {
    onState: (st, d) => {
      if (st === 'ready') {
        title.textContent = runner.playerColor === 'w' ? 'Juegan blancas' : 'Juegan negras'
        status.textContent = 'Tu turno.'
      } else if (st === 'good') {
        status.textContent = '¡Bien! Sigue…'
      } else if (st === 'wrong') {
        clear(status).append(sanNode(d.san, runner.playerColor), ' no es la jugada. Prueba otra vez.')
      } else if (st === 'hint') {
        status.textContent = d.level === 1 ? 'Mira la pieza resaltada.' : 'La flecha indica la jugada.'
      } else if (st === 'solved' || st === 'shown') {
        if (!counted) {
          counted = true
          exercise(st === 'solved' && !d.failed)
        }
        const sol = runner.solutionSan()
        clear(feedback).appendChild(
          h(
            'p.' + (st === 'solved' && !runner.failed ? 'good-txt' : 'muted'),
            st === 'solved' ? (runner.failed ? 'Resuelto, aunque no al primer intento. ' : '¡Resuelto! ') : 'Solución: ',
            ...sol.map((s, i) => [sanNode(s, (runner.playerColor === 'w') === (i % 2 === 0) ? 'w' : 'b'), ' ']),
          ),
        )
        if (explain) feedback.appendChild(h('p.muted', coachText(explain)))
        renderActs(true)
      }
    },
  })
  function renderActs(done) {
    clear(acts)
    if (!done) {
      acts.append(btn('Pista', () => runner.hint(), { icon: 'hint', cls: 'btn-sm' }), btn('Ver solución', () => runner.showSolution(), { icon: 'eye', cls: 'btn-sm' }))
    } else {
      acts.append(btn('Continuar', next, { primary: true, icon: 'next' }), btn('Repetir', () => {
        clear(feedback)
        runner.retry()
        renderActs(false)
      }, { icon: 'retry', cls: 'btn-sm' }))
      if (aiEnabled()) acts.append(btn('Explícamelo', () => explainPuzzle(runner, theme), { icon: 'sparkle', cls: 'btn-sm' }))
    }
  }
  renderActs(false)
  runner.load(pz)
  return { cleanup: () => {} }
}

export function explainPuzzle(runner, theme) {
  const fen = runner.playerFen()
  const sol = runner.solutionSan()
  const ctx = `Problema de táctica. Posición (FEN) desde la que juega el alumno: ${fen}. Solución correcta (SAN inglesa): ${sol.join(' ')}.${theme ? ' Tema: ' + (THEME_ES[theme] || theme) + '.' : ''}`
  const chat = chatPanel({
    context: ctx,
    board: { fen, orientation: runner.playerColor },
    seed: 'Explícame la idea de este problema: qué patrón tengo que reconocer y por qué funciona la solución. Comprueba con el motor lo que digas.',
  })
  const m = modal({ title: 'Tu coach', body: chat.el, wide: true, onClose: () => chat.destroy() })
  m.box.classList.add('coach-modal')
}

// ---- stars mini-game -----------------------------------------------------------
const DIRS = {
  R: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  B: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  Q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
}
const sqXY = (s) => [s.charCodeAt(0) - 97, parseInt(s[1], 10) - 1]
const xySq = (x, y) => String.fromCharCode(97 + x) + (y + 1)

function starMoves(piece, from, blockers) {
  const [x, y] = sqXY(from)
  const out = []
  const inB = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8
  if (piece === 'N') {
    for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (inB(x + dx, y + dy)) out.push(xySq(x + dx, y + dy))
  } else if (piece === 'K') {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && inB(x + dx, y + dy)) out.push(xySq(x + dx, y + dy))
  } else if (piece === 'P') {
    const one = xySq(x, y + 1)
    if (inB(x, y + 1) && !blockers[one]) {
      out.push(one)
      if (y === 1 && !blockers[xySq(x, y + 2)]) out.push(xySq(x, y + 2))
    }
    for (const dx of [-1, 1]) {
      const s = inB(x + dx, y + 1) ? xySq(x + dx, y + 1) : null
      if (s && blockers[s]) out.push(s)
    }
  } else {
    for (const [dx, dy] of DIRS[piece]) {
      let a = x + dx
      let b = y + dy
      while (inB(a, b)) {
        const s = xySq(a, b)
        out.push(s)
        if (blockers[s]) break
        a += dx
        b += dy
      }
    }
  }
  return out
}

function minMoves(piece, start, stars, blockers) {
  // BFS over (square, collected mask)
  const idx = Object.fromEntries(stars.map((s, i) => [s, i]))
  const full = (1 << stars.length) - 1
  const seen = new Set([start + ':0'])
  let frontier = [[start, 0]]
  for (let d = 0; d < 30; d++) {
    const nextF = []
    for (const [sq, mask] of frontier) {
      if (mask === full) return d
      const bl = { ...blockers }
      for (const s in bl) if (idx[s] != null && mask & (1 << idx[s])) delete bl[s]
      for (const t of starMoves(piece, sq, bl)) {
        const nm = idx[t] != null ? mask | (1 << idx[t]) : mask
        const k = t + ':' + nm
        if (!seen.has(k)) {
          seen.add(k)
          nextF.push([t, nm])
        }
      }
    }
    frontier = nextF
  }
  return null
}

function starsGame(body, b, next, exercise) {
  const { boardEl, side } = twoCol(body)
  const board = newBoard(boardEl, { showDests: true })
  const best = minMoves(b.piece, b.start, b.stars, b.blockers || {})
  let pos = b.start
  let moves = 0
  let left = new Set(b.stars)
  const blockers = { ...(b.blockers || {}) }
  const info = h('p.muted')
  const feedback = h('div')
  const acts = h('div.btn-row')
  sidePanel(side, h('h4', 'Recoge las estrellas: ' + (b.title || '')), h('p', `Mínimo posible: ${best} jugadas.`), info, feedback, acts)
  function fen() {
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null))
    const put = (sq, ch) => {
      const [x, y] = sqXY(sq)
      grid[7 - y][x] = ch
    }
    put(pos, b.piece)
    for (const s in blockers) put(s, blockers[s] === 'bP' ? 'p' : 'p')
    return grid.map((row) => {
      let out = ''
      let e = 0
      for (const c of row) {
        if (!c) e++
        else {
          if (e) out += e
          e = 0
          out += c
        }
      }
      return out + (e ? e : '')
    }).join('/') + ' w - - 0 1'
  }
  function render() {
    board.setPosition(fen(), { animate: true, check: false })
    board.setCircles([...left].map((s) => ({ sq: s, shape: 'star' })))
    const dests = new Map([[pos, starMoves(b.piece, pos, blockers)]])
    board.setMovable(left.size ? 'w' : null, left.size ? dests : new Map())
    info.textContent = `Llevas ${moves} ${moves === 1 ? 'jugada' : 'jugadas'}. ${left.size === 1 ? 'Falta 1 estrella' : `Faltan ${left.size} estrellas`}.`
  }
  board.opts.onMove = (from, to) => {
    pos = to
    moves++
    if (blockers[to]) delete blockers[to]
    if (left.has(to)) {
      left.delete(to)
      playSound('correct')
    } else playSound('move')
    render()
    if (!left.size) {
      const perfect = moves <= best
      exercise(perfect)
      clear(feedback).appendChild(h('p.' + (perfect ? 'good-txt' : 'muted'), perfect ? `¡Perfecto! ${moves} jugadas, el mínimo posible.` : `¡Conseguido en ${moves} jugadas! Se podía en ${best}. ¿Lo intentas otra vez?`))
      clear(acts).append(btn('Continuar', next, { primary: true, icon: 'next' }), btn('Repetir', reset, { icon: 'retry', cls: 'btn-sm' }))
    }
  }
  function reset() {
    pos = b.start
    moves = 0
    left = new Set(b.stars)
    Object.assign(blockers, b.blockers || {})
    clear(feedback)
    clear(acts)
    render()
  }
  render()
}

// ---- play vs engine -------------------------------------------------------------
function playPage(body, b, { next, exercise }) {
  const { boardEl, side } = twoCol(body)
  const userColor = b.fen.split(' ')[1]
  const board = newBoard(boardEl, { orientation: userColor })
  const status = h('p.muted')
  const feedback = h('div')
  const acts = h('div.btn-row')
  sidePanel(side, h('h4', 'Juega contra el motor'), h('p', b.prompt), status, feedback, acts)
  let counted = false
  const hintBtn = () => btn('Pista', () => game.hint(), { icon: 'hint', cls: 'btn-sm' })
  const game = engineGame({
    board,
    fen: b.fen,
    goal: b.goal,
    maxMoves: b.maxMoves,
    onChange: (st) => {
      status.textContent = st.over ? '' : b.goal === 'hold' ? `Aguanta: llevas ${st.userMoves} de ${b.maxMoves} jugadas.` : `Jugadas: ${st.userMoves} de ${b.maxMoves} como máximo.`
    },
    onEnd: ({ ok, msg }) => {
      // only the first attempt counts for the lesson score
      if (!counted) exercise(ok)
      counted = true
      clear(feedback).appendChild(h('p.' + (ok ? 'good-txt' : 'bad-txt'), msg))
      clear(acts).append(
        ok ? btn('Continuar', next, { primary: true, icon: 'next' }) : btn('Saltar', next, { icon: 'next' }),
        btn(
          'Repetir',
          () => {
            clear(feedback)
            clear(acts).append(hintBtn())
            game.restart()
          },
          { icon: 'retry', cls: ok ? 'btn-sm' : '' },
        ),
      )
    },
  })
  acts.appendChild(hintBtn())
  return { cleanup: () => game.destroy() }
}

// ---- candidate moves --------------------------------------------------------------
function candidatesPage(body, b, { next, exercise }) {
  const { boardEl, side } = twoCol(body)
  const color = b.fen.split(' ')[1]
  const board = newBoard(boardEl, { orientation: color })
  const picks = []
  const list = h('div.stack')
  const feedback = h('div')
  const acts = h('div.btn-row')
  sidePanel(side, h('h4', color === 'w' ? 'Juegan blancas' : 'Juegan negras'), h('p', b.prompt + ' Primero revisa jaques, capturas y amenazas.'), list, feedback, acts)
  let destroyed = false
  function render() {
    board.setPosition(b.fen, { animate: false })
    board.setArrows(picks.map((p) => ({ from: p.from, to: p.to, color: 'user' })))
    if (picks.length < 3) board.enableMoves(b.fen, color)
    else board.disableMoves()
    clear(list)
    picks.forEach((p, i) => list.appendChild(h('div.row', h('span.chip.num', String(i + 1)), sanNode(p.san, color), p.score ? h('span.faint.num', fmtScore(p.score)) : null)))
    if (!picks.length) list.appendChild(h('p.faint', 'Haz una jugada en el tablero para marcarla como candidata.'))
  }
  board.opts.onMove = async (from, to, promo) => {
    const c = new Chess(b.fen)
    let m
    try {
      m = c.move({ from, to, promotion: promo })
    } catch (e) {
      m = null
    }
    if (!m) return render()
    if (picks.some((p) => p.uci === from + to + (m.promotion || ''))) return render()
    picks.push({ from, to, san: m.san, uci: from + to + (m.promotion || '') })
    render()
    if (picks.length === 3) compare()
  }
  async function compare() {
    clear(feedback).appendChild(h('p', h('span.spinner'), ' Comparando con el motor…'))
    const eng = await engines.analysis()
    const ev = await evalPosition(eng, { fen: b.fen, depth: 14, multipv: 3 })
    if (destroyed) return
    for (const p of picks) {
      const c = new Chess(b.fen)
      c.move(uciToMove(p.uci))
      const e2 = await evalPosition(eng, { fen: c.fen(), depth: 12, multipv: 1 })
      const sc = e2.terminal ? e2.terminal : e2.lines[0] ? e2.lines[0].score : { cp: 0 }
      // the score after the move is from the opponent's view: flip it
      p.score = sc.mate != null ? { mate: -sc.mate } : { cp: -sc.cp }
    }
    if (destroyed) return
    const top = ev.lines.map((l) => ({ uci: l.uci, san: pvToSan(b.fen, [l.uci], 1)[0], score: l.score }))
    const found = picks.some((p) => p.uci === top[0].uci)
    exercise(found)
    render()
    board.setArrows([...picks.map((p) => ({ from: p.from, to: p.to, color: 'user' })), ...top.slice(0, 1).map((t) => ({ ...uciToMove(t.uci), color: 'best' }))])
    clear(feedback).append(
      h('p.' + (found ? 'good-txt' : 'muted'), found ? '¡La mejor jugada estaba entre tus candidatas!' : 'La mejor jugada no estaba entre tus candidatas. Mira cuál era y piensa qué te faltó revisar.'),
      h('strong', 'Candidatas del motor (evaluación para el bando que mueve):'),
      ...top.map((t, i) => h('div.row', h('span.chip.num', String(i + 1)), sanNode(t.san, color), h('span.faint.num', fmtScore(t.score)))),
    )
    clear(acts).append(btn('Continuar', next, { primary: true, icon: 'next' }))
  }
  render()
  return { cleanup: () => (destroyed = true) }
}
