// Tactics trainer: rated puzzles, themes, puzzle rush, Woodpecker cycles
// and spaced-repetition review (failed puzzles and mistakes from your games).
import { h, clear, fmtClock, shuffle, uid, plural } from '../core/util.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { engines } from '../core/engine.js'
import { Board } from '../ui/board.js'
import { PuzzleRunner, loadPuzzles, puzzlesData, THEME_ES, dailyPuzzle } from '../ui/puzzle.js'
import { analyzeMoveQuick } from '../logic/analyze.js'
import { Chess, uciToMove } from '../core/chess.js'
import { moveSound, play as playSound } from '../core/sound.js'
import { coachAvatar, btn, seg, sanNode, toast, progressBar, iconBtn } from '../ui/components.js'
import { THEME_INFO } from '../content/themes.js'
import { todayStr } from '../core/util.js'
import { lessonById } from '../content/lessons.js'
import { CLASSES } from '../logic/classify.js'
import { CLS_GLYPH, ICONS } from '../ui/icons.js'
import { aiEnabled } from './coach.js'
import { explainPuzzle } from './lessons.js'

const SRS_DAYS = [1, 3, 7, 14, 30]
const THEME_GROUPS = [
  ['Mates', ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'hookMate', 'dovetailMate']],
  ['Motivos tácticos', ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'hangingPiece', 'trappedPiece', 'capturingDefender', 'deflection', 'attraction', 'intermezzo', 'clearance', 'interference', 'xRayAttack', 'sacrifice', 'quietMove', 'defensiveMove', 'attackingF2F7', 'kingsideAttack', 'exposedKing']],
  ['Finales', ['pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame', 'queenRookEndgame', 'promotion', 'advancedPawn', 'zugzwang']],
  ['Fases', ['opening', 'middlegame', 'endgame']],
]

export function mount(root, params = {}) {
  const view = h('div.view')
  root.appendChild(view)
  let mode = params.mode || 'rated'
  let destroyed = false
  let cleanup = null
  const head = h(
    'div.view-head',
    h('div', h('h1', 'Táctica'), h('p', 'La táctica decide la mayoría de partidas entre aficionados. Entrena a diario: los patrones se aprenden a base de repetición.')),
  )
  view.appendChild(head)
  const modes = seg(
    [
      ['rated', 'Entrenamiento'],
      ['themes', 'Por temas'],
      ['rush', 'Contrarreloj'],
      ['cycles', 'Ciclos'],
      ['review', 'Repaso'],
    ],
    mode,
    (v) => {
      mode = v
      params = {}
      start()
    },
  )
  view.appendChild(h('div', { style: { marginBottom: '16px' } }, modes))
  const area = h('div')
  view.appendChild(area)
  area.appendChild(h('div.empty', h('span.spinner'), ' Cargando problemas…'))
  loadPuzzles()
    .then(() => !destroyed && start())
    .catch(() => {
      clear(area).appendChild(h('div.empty', 'No se han podido cargar los problemas. Recarga la página.'))
    })

  function start() {
    if (cleanup) cleanup()
    cleanup = null
    clear(area)
    const r = MODES[mode](area, params)
    cleanup = r && r.cleanup
  }
  return {
    unmount() {
      destroyed = true
      cleanup && cleanup()
    },
  }
}

// ---- shared trainer layout ----------------------------------------------------
function trainer(area, { showRating = true } = {}) {
  const stage = h('div.stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.append(boardEl)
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
  return { board, body, side }
}

function ratingUpdate(won, puzzleRating) {
  const pr = store.profile.ratings.puzzle
  const exp = 1 / (1 + Math.pow(10, (puzzleRating - pr.r) / 400))
  const K = Math.max(16, pr.rd / 6)
  const delta = Math.round(K * ((won ? 1 : 0) - exp))
  store.mutate((p) => {
    p.ratings.puzzle.r = Math.max(100, p.ratings.puzzle.r + delta)
    p.ratings.puzzle.rd = Math.max(60, Math.round(p.ratings.puzzle.rd * 0.95))
    p.ratings.puzzle.n++
    p.ratings.puzzle.hist = [...(p.ratings.puzzle.hist || []), [Date.now(), p.ratings.puzzle.r]].slice(-300)
  })
  return delta
}

function recordResult(pz, ok, { srs = true } = {}) {
  store.mutate((p) => {
    const P = p.puzzles
    if (ok) {
      P.solved++
      P.streak++
      P.bestStreak = Math.max(P.bestStreak, P.streak)
    } else {
      P.failed++
      P.streak = 0
    }
    P.seen = [pz.id, ...P.seen.filter((x) => x !== pz.id)].slice(0, 400)
    for (const t of pz.themes || []) {
      const th = P.themes[t] || { ok: 0, ko: 0 }
      if (ok) th.ok++
      else th.ko++
      P.themes[t] = th
    }
    if (srs) {
      const cur = P.srs[pz.id]
      if (!ok) P.srs[pz.id] = { box: 0, due: Date.now() + SRS_DAYS[0] * 86400000 }
      else if (cur) {
        const box = cur.box + 1
        if (box >= SRS_DAYS.length) delete P.srs[pz.id]
        else P.srs[pz.id] = { box, due: Date.now() + SRS_DAYS[box] * 86400000 }
      }
      // keep the review queue bounded
      const ids = Object.keys(P.srs)
      if (ids.length > 300) for (const k of ids.slice(0, ids.length - 300)) delete P.srs[k]
    }
  })
  store.activity('puzzle')
}

function puzzleInfo(pz, showThemes) {
  const row = h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } }, h('span.chip.num', `Dificultad ${pz.rating}`))
  if (showThemes)
    for (const t of pz.themes) {
      if (['short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster', 'superGM', 'crushing', 'advantage', 'middlegame', 'opening', 'endgame'].includes(t)) continue
      row.appendChild(h('span.chip', THEME_ES[t] || t))
    }
  return row
}

/** Generic single-puzzle session used by several modes. */
function puzzleSession(area, { nextPuzzle, rated = false, srs = true, onDone, headerExtra, title }) {
  const { board, body } = trainer(area)
  let runner
  let current = null
  let resultShown = false
  const headerBox = h('div')
  const prompt = h('h3')
  const status = h('p.muted')
  const info = h('div')
  const feedback = h('div')
  const acts = h('div.btn-row')
  body.append(headerBox, prompt, status, info, feedback, acts)
  function renderHeader() {
    clear(headerBox)
    if (headerExtra) headerBox.appendChild(headerExtra())
    else if (rated) headerBox.appendChild(h('div.spread', h('div.stat', h('span.v', String(Math.round(store.profile.ratings.puzzle.r))), h('span.k', 'Tu puntuación de táctica')), h('div.stat', h('span.v', String(store.profile.puzzles.streak)), h('span.k', 'racha'))))
  }
  runner = new PuzzleRunner(board, {
    onState: (st, d) => {
      if (st === 'ready') {
        prompt.textContent = runner.playerColor === 'w' ? 'Juegan blancas' : 'Juegan negras'
        status.textContent = (typeof title === 'function' ? title(current) : title) || 'Encuentra la mejor jugada.'
      } else if (st === 'good') status.textContent = '¡Bien! Sigue…'
      else if (st === 'wrong') clear(status).append(sanNode(d.san, runner.playerColor), ' no es la solución. Sigue intentándolo o pide una pista.')
      else if (st === 'hint') status.textContent = d.level === 1 ? 'Pista: mira la pieza resaltada.' : 'La flecha muestra la jugada.'
      else if (st === 'solved' || st === 'shown') finish(st === 'solved' && !runner.failed, d)
    },
  })
  function finish(ok, d) {
    if (resultShown) {
      // a repeated puzzle does not count again
      clear(acts).append(btn('Siguiente', () => load(), { primary: true, icon: 'next' }))
      return
    }
    resultShown = true
    let delta = null
    if (rated) delta = ratingUpdate(ok, current.rating)
    recordResult(current, ok, { srs })
    renderHeader()
    clear(info).appendChild(puzzleInfo(current, true))
    const sol = runner.solutionSan()
    clear(feedback).append(
      h('p.' + (ok ? 'good-txt' : 'bad-txt'), ok ? '¡Correcto! ' : 'Fallado. ', delta != null ? `(${delta >= 0 ? '+' : ''}${delta})` : ''),
      h('p.muted', 'Solución: ', ...sol.map((s, i) => [sanNode(s, (runner.playerColor === 'w') === (i % 2 === 0) ? 'w' : 'b'), ' '])),
    )
    clear(acts).append(btn('Siguiente', () => load(), { primary: true, icon: 'next' }), btn('Repetir', () => replay(), { icon: 'retry', cls: 'btn-sm' }))
    if (aiEnabled()) acts.appendChild(btn('Explícamelo', () => explainPuzzle(runner, mainTheme(current)), { icon: 'sparkle', cls: 'btn-sm' }))
    onDone && onDone(current, ok, d)
  }
  function mainTheme(pz) {
    return (pz.themes || []).find((t) => THEME_ES[t] && !['short', 'long', 'veryLong', 'oneMove', 'crushing', 'advantage', 'middlegame', 'endgame', 'opening', 'master'].includes(t)) || null
  }
  function replay() {
    resultShown = true // repeats don't count
    clear(feedback)
    runner.retry()
    renderActsPlaying()
  }
  function renderActsPlaying() {
    clear(acts).append(btn('Pista', () => runner.hint(), { icon: 'hint', cls: 'btn-sm' }), btn('Ver solución', () => runner.showSolution(), { icon: 'eye', cls: 'btn-sm' }))
  }
  function load() {
    const pz = nextPuzzle()
    if (!pz) {
      clear(body).appendChild(h('div.empty', h('p', 'No quedan problemas en esta selección.')))
      return
    }
    current = pz
    resultShown = false
    clear(info)
    clear(feedback)
    renderHeader()
    renderActsPlaying()
    runner.load(pz)
  }
  load()
  return { load, runner, board }
}

// ---- modes --------------------------------------------------------------------
const MODES = {
  rated(area, params = {}) {
    const data = puzzlesData()
    let first = null
    if (params.daily) {
      const d = store.touchDaily()
      first = (d.dailyPuzzle && data.find((p) => p.id === d.dailyPuzzle)) || dailyPuzzle(Math.round(store.profile.ratings.puzzle.r), todayStr())
      if (first && d.dailyPuzzle !== first.id) store.mutate((p) => (p.daily.dailyPuzzle = first.id))
    }
    return puzzleSession(area, {
      rated: true,
      title: (pz) => (pz && pz.id === store.profile.daily.dailyPuzzle ? 'Problema del día: encuentra la mejor jugada.' : null),
      onDone: (pz, ok) => {
        if (pz.id === store.profile.daily.dailyPuzzle && !store.profile.daily.dailyDone)
          store.mutate((p) => {
            p.daily.dailyDone = true
            p.daily.dailyOk = ok
            if (ok) p.stats.dailySolved = (p.stats.dailySolved || 0) + 1
          })
      },
      nextPuzzle: () => {
        if (first) {
          const f = first
          first = null
          return f
        }
        const r = store.profile.ratings.puzzle.r
        const seen = new Set(store.profile.puzzles.seen)
        for (const w of [100, 200, 350, 600, 3000]) {
          const pool = data.filter((p) => p.rating >= r - w && p.rating <= r + w * 0.8 && !seen.has(p.id))
          if (pool.length) return pool[Math.floor(Math.random() * pool.length)]
        }
        return data[Math.floor(Math.random() * data.length)]
      },
    })
  },

  themes(area, params) {
    const data = puzzlesData()
    const counts = {}
    for (const p of data) for (const t of p.themes) counts[t] = (counts[t] || 0) + 1
    if (params.theme) return themeRun(area, params.theme)
    const wrap = h('div.stack')
    area.appendChild(wrap)
    const stats = store.profile.puzzles.themes
    for (const [g, list] of THEME_GROUPS) {
      wrap.appendChild(h('h3.section-title', g))
      const grid = h('div.theme-grid')
      for (const t of list) {
        if (!counts[t]) continue
        const st = stats[t]
        const pct = st && st.ok + st.ko ? Math.round((st.ok / (st.ok + st.ko)) * 100) : null
        grid.appendChild(
          h(
            'button.theme-card',
            { type: 'button', on: { click: () => app.navigate('puzzles', { mode: 'themes', theme: t }) } },
            h('strong', THEME_ES[t] || t),
            THEME_INFO[t] ? h('span.theme-desc', THEME_INFO[t].d) : null,
            h('span.muted.num', `${counts[t]} problemas${pct != null ? ` · ${pct} % de acierto` : ''}`),
          ),
        )
      }
      wrap.appendChild(grid)
    }
  },

  rush(area) {
    const wrap = h('div.stack')
    area.appendChild(wrap)
    const best = store.profile.puzzles.rush || {}
    wrap.appendChild(
      h(
        'div.card.stack',
        { style: { maxWidth: '640px' } },
        h('h3', 'Contrarreloj'),
        h('p.muted', 'Resuelve todos los problemas que puedas antes de que acabe el tiempo. Empiezan fáciles y se van complicando. Tres fallos y se acaba.'),
        h('div.row', h('span.chip.num', `Récord 3 min: ${best.m3 || 0}`), h('span.chip.num', `Récord 5 min: ${best.m5 || 0}`)),
        h('div.btn-row', btn('3 minutos', () => runRush(area, 3), { primary: true, icon: 'clock' }), btn('5 minutos', () => runRush(area, 5), { icon: 'clock' })),
      ),
    )
  },

  cycles(area) {
    return cyclesView(area)
  },

  review(area) {
    return reviewView(area)
  },
}

function themeRun(area, theme) {
  const data = puzzlesData()
  const r = store.profile.ratings.puzzle.r
  const pool = data.filter((p) => p.themes.includes(theme)).sort((a, b) => Math.abs(a.rating - r) - Math.abs(b.rating - r))
  let near = shuffle(pool.slice(0, 60))
  let i = 0
  const info = THEME_INFO[theme]
  const lesson = info && info.lesson ? lessonById(info.lesson) : null
  const back = h(
    'div.stack',
    { style: { gap: '6px' } },
    h('div.spread', h('strong', THEME_ES[theme] || theme), btn('Otros temas', () => app.navigate('puzzles', { mode: 'themes' }), { cls: 'btn-sm', icon: 'prev' })),
    info ? h('p.muted.small', { style: { margin: 0 } }, info.d) : null,
    lesson ? h('p.faint.small', { style: { margin: 0 } }, 'Repasa la teoría: ', h('a', { href: '#lessons', on: { click: (e) => (e.preventDefault(), app.navigate('lessons', { lesson: lesson.id })) } }, `lección «${lesson.title}»`)) : null,
  )
  return puzzleSession(area, {
    rated: true,
    title: `Tema: ${THEME_ES[theme] || theme}.`,
    headerExtra: () => back,
    nextPuzzle: () => {
      if (i >= near.length) {
        near = shuffle(pool.slice(0, 120))
        i = 0
      }
      return near[i++]
    },
  })
}

// ---- puzzle rush ----------------------------------------------------------------
function runRush(area, minutes) {
  clear(area)
  const data = puzzlesData()
  const { board, body } = trainer(area)
  let level = Math.max(500, store.profile.ratings.puzzle.r - 450)
  let score = 0
  let strikes = 0
  let over = false
  const endAt = Date.now() + minutes * 60000
  const clock = h('div.clock.active')
  const scoreEl = h('div.stat', h('span.v', '0'), h('span.k', 'resueltos'))
  const strikesEl = h('div.row')
  const status = h('p.muted')
  body.append(h('div.spread', scoreEl, clock), strikesEl, status)
  const used = new Set()
  const runner = new PuzzleRunner(board, {
    onState: (st, d) => {
      if (over) return
      if (st === 'ready') status.textContent = runner.playerColor === 'w' ? 'Juegan blancas' : 'Juegan negras'
      else if (st === 'wrong') {
        strikes++
        renderStrikes()
        playSound('wrong')
        if (strikes >= 3) return end()
        setTimeout(next, 500)
      } else if (st === 'solved') {
        score++
        level += 55
        scoreEl.querySelector('.v').textContent = String(score)
        store.activity('puzzle')
        setTimeout(next, 250)
      }
    },
  })
  function renderStrikes() {
    clear(strikesEl)
    for (let i = 0; i < 3; i++) strikesEl.appendChild(h('span.strike' + (i < strikes ? '.on' : ''), { html: ICONS.x }))
  }
  function next() {
    if (over) return
    const pool = data.filter((p) => p.rating >= level - 80 && p.rating <= level + 120 && !used.has(p.id) && p.moves.length <= 6)
    const pz = pool[Math.floor(Math.random() * pool.length)] || data[Math.floor(Math.random() * data.length)]
    used.add(pz.id)
    runner.load(pz, { animateFirst: false })
  }
  const timer = setInterval(() => {
    const left = endAt - Date.now()
    clock.textContent = fmtClock(left)
    clock.classList.toggle('low', left < 20000)
    if (left <= 0) end()
  }, 200)
  function end() {
    if (over) return
    over = true
    clearInterval(timer)
    board.disableMoves()
    playSound('end')
    const key = minutes === 3 ? 'm3' : 'm5'
    const prevBest = (store.profile.puzzles.rush || {})[key] || 0
    if (score > prevBest) store.mutate((p) => (p.puzzles.rush = { ...(p.puzzles.rush || {}), [key]: score }))
    clear(body).append(
      h('div.coach', coachAvatar(), h('div.coach-say', h('h3', `¡${plural(score, 'problema resuelto', 'problemas resueltos')}!`), h('p', score > prevBest ? '¡Nuevo récord personal!' : `Tu récord es ${prevBest}.`))),
      h('div.btn-row', btn('Otra vez', () => runRush(area, minutes), { primary: true, icon: 'retry' }), btn('Volver', () => app.navigate('puzzles', { mode: 'rush' }))),
    )
  }
  renderStrikes()
  next()
  return { cleanup: () => clearInterval(timer) }
}

// ---- Woodpecker cycles -----------------------------------------------------------
function cyclesView(area) {
  const sets = store.profile.puzzles.sets || []
  const wrap = h('div.stack')
  area.appendChild(wrap)
  wrap.appendChild(
    h(
      'div.card.stack',
      h('h3', 'Ciclos (método Woodpecker)'),
      h(
        'p.muted',
        'Eliges un bloque de problemas y lo resuelves entero varias veces, cada ciclo más rápido que el anterior. La repetición convierte los patrones en reflejos (Smith y Tikkanen). Como recomienda Dan Heisman, los bloques se forman con problemas de tu nivel o algo más fáciles.',
      ),
      h(
        'div.btn-row',
        btn('Nuevo bloque de 25', () => createSet(25), { primary: true, icon: 'plus' }),
        btn('De 50', () => createSet(50), { icon: 'plus' }),
        btn('De 100', () => createSet(100), { icon: 'plus' }),
      ),
    ),
  )
  for (const set of sets.slice().reverse()) {
    const last = set.cycles[set.cycles.length - 1]
    const inProgress = last && !last.end
    const doneCycles = set.cycles.filter((c) => c.end)
    const prevMs = doneCycles.length ? doneCycles[doneCycles.length - 1].ms : null
    const rows = doneCycles.map((c, i) => h('div.row', h('span.chip.num', `Ciclo ${i + 1}`), h('span.num', fmtClock(c.ms)), h('span.muted.num', `${c.ok}/${c.n} bien`)))
    wrap.appendChild(
      h(
        'div.card.stack',
        h('div.spread', h('strong', set.name), h('span.muted.num', `${set.ids.length} problemas · ${doneCycles.length} ciclos`)),
        ...rows,
        inProgress ? h('p.muted', `Ciclo ${set.cycles.length} en curso: ${last.pos}/${set.ids.length}.`) : prevMs ? h('p.muted', `Objetivo del siguiente ciclo: ${fmtClock(prevMs / 2)} (la mitad que el anterior).`) : null,
        h('div.btn-row', btn(inProgress ? 'Continuar ciclo' : doneCycles.length ? 'Empezar siguiente ciclo' : 'Empezar primer ciclo', () => runCycle(area, set.id), { primary: true, icon: 'repeat' }), btn('Borrar', () => {
          store.mutate((p) => (p.puzzles.sets = p.puzzles.sets.filter((x) => x.id !== set.id)))
          app.navigate('puzzles', { mode: 'cycles' })
        }, { cls: 'btn-ghost' })),
      ),
    )
  }
  function createSet(n) {
    const data = puzzlesData()
    const r = store.profile.ratings.puzzle.r
    const pool = shuffle(data.filter((p) => p.rating >= r - 350 && p.rating <= r + 50 && p.moves.length <= 8))
    const ids = pool.slice(0, n).sort((a, b) => a.rating - b.rating).map((p) => p.id)
    const set = { id: uid('w'), name: `Bloque de ${ids.length} (${new Date().toLocaleDateString('es-ES')})`, ids, created: Date.now(), cycles: [] }
    store.mutate((p) => (p.puzzles.sets = [...(p.puzzles.sets || []), set].slice(-6)))
    app.navigate('puzzles', { mode: 'cycles' })
  }
}

function runCycle(area, setId) {
  clear(area)
  const data = puzzlesData()
  const byId = new Map(data.map((p) => [p.id, p]))
  const getSet = () => store.profile.puzzles.sets.find((s) => s.id === setId)
  let set = getSet()
  let cyc = set.cycles[set.cycles.length - 1]
  if (!cyc || cyc.end) {
    store.mutate(() => set.cycles.push({ start: Date.now(), pos: 0, ok: 0, n: set.ids.length, ms: 0, end: null }))
    set = getSet()
    cyc = set.cycles[set.cycles.length - 1]
  }
  let segStart = Date.now()
  const clock = h('div.clock.active')
  const bar = progressBar((cyc.pos / set.ids.length) * 100)
  const timer = setInterval(() => (clock.textContent = fmtClock(cyc.ms + (Date.now() - segStart))), 250)
  const countEl = h('span.muted.num')
  const setCount = () => (countEl.textContent = `${cyc.pos} de ${set.ids.length}`)
  setCount()
  const headerExtra = () => h('div.stack', h('div.spread', h('strong', `Ciclo ${set.cycles.length}`), clock), bar, countEl)
  const sess = puzzleSession(area, {
    srs: true,
    headerExtra,
    nextPuzzle: () => {
      if (cyc.pos >= set.ids.length) {
        finishCycle()
        return null
      }
      return byId.get(set.ids[cyc.pos])
    },
    onDone: (pz, ok) => {
      store.mutate(() => {
        cyc.pos++
        if (ok) cyc.ok++
        cyc.ms += Date.now() - segStart
        segStart = Date.now()
      })
      bar.set((cyc.pos / set.ids.length) * 100)
      setCount()
    },
  })
  function finishCycle() {
    clearInterval(timer)
    store.mutate(() => (cyc.end = Date.now()))
    playSound('end')
    setTimeout(() => {
      clear(area).appendChild(
        h(
          'div.card.stack',
          { style: { maxWidth: '640px' } },
          h('h3', `Ciclo completado en ${fmtClock(cyc.ms)}`),
          h('p.muted', `${cyc.ok} de ${cyc.n} resueltos sin fallo. En el siguiente ciclo intenta tardar la mitad: así se automatizan los patrones.`),
          btn('Volver a los ciclos', () => app.navigate('puzzles', { mode: 'cycles' }), { primary: true }),
        ),
      )
    }, 50)
  }
  return {
    cleanup: () => {
      clearInterval(timer)
      // save time spent so far
      store.mutate(() => {
        cyc.ms += Date.now() - segStart
        segStart = Date.now()
      })
    },
  }
}

// ---- spaced repetition review --------------------------------------------------
function reviewView(area) {
  const data = puzzlesData()
  const byId = new Map(data.map((p) => [p.id, p]))
  const now = Date.now()
  const duePuzzles = Object.entries(store.profile.puzzles.srs || {})
    .filter(([, v]) => v.due <= now)
    .map(([id]) => byId.get(id))
    .filter(Boolean)
  const dueMistakes = (store.profile.mistakes || []).filter((m) => (m.due || 0) <= now)
  const wrap = h('div.stack')
  area.appendChild(wrap)
  const totalSrs = Object.keys(store.profile.puzzles.srs || {}).length
  wrap.appendChild(
    h(
      'div.grid.grid-2',
      h(
        'div.card.stack',
        h('h3', 'Problemas fallados'),
        h('p.muted', `Vuelven a los 1, 3, 7, 14 y 30 días hasta que los dominas. Pendientes hoy: ${duePuzzles.length} (de ${totalSrs} en repaso).`),
        btn('Repasar problemas', () => runList(area, duePuzzles, true), { primary: !!duePuzzles.length, icon: 'repeat', disabled: !duePuzzles.length }),
      ),
      h(
        'div.card.stack',
        h('h3', 'Aprende de tus errores'),
        h('p.muted', `Posiciones de tus partidas revisadas donde cometiste un error. Encuentra una jugada mejor. Pendientes hoy: ${dueMistakes.length} (de ${(store.profile.mistakes || []).length}).`),
        btn('Repasar mis errores', () => runMistakes(area, dueMistakes), { primary: !!dueMistakes.length, icon: 'target', disabled: !dueMistakes.length }),
      ),
    ),
  )
}

function runList(area, list, srs) {
  clear(area)
  let i = 0
  puzzleSession(area, {
    srs,
    title: 'Repaso: ya fallaste este problema. ¿Lo recuerdas?',
    nextPuzzle: () => list[i++] || null,
  })
}

function runMistakes(area, list) {
  clear(area)
  const { board, body } = trainer(area)
  let i = 0
  let cur = null
  const title = h('h3')
  const status = h('p.muted')
  const feedback = h('div')
  const acts = h('div.btn-row')
  body.append(title, status, feedback, acts)
  function load() {
    cur = list[i++]
    if (!cur) {
      clear(body).appendChild(h('div.empty', h('p', '¡Repaso terminado por hoy!'), btn('Volver', () => app.navigate('puzzles', { mode: 'review' }), { primary: true })))
      return
    }
    const color = cur.fen.split(' ')[1]
    board.setOrientation(color)
    board.setPosition(cur.fen, { animate: false })
    board.setArrows([])
    board.setBadges([])
    board.enableMoves(cur.fen, color)
    title.textContent = (color === 'w' ? 'Juegan blancas' : 'Juegan negras') + ' · posición de tu partida'
    status.textContent = `Aquí jugaste ${cur.san} (${CLASSES[cur.cls] ? CLASSES[cur.cls].label.toLowerCase() : 'error'}). Encuentra una jugada mejor.`
    clear(feedback)
    clear(acts).append(
      btn('Ver la mejor', () => {
        const m = uciToMove(cur.best)
        board.setArrows([{ from: m.from, to: m.to, color: 'best' }])
        grade(false)
      }, { icon: 'eye', cls: 'btn-sm' }),
      btn('Abrir la partida', () => app.navigate('review', { id: cur.gameId }), { cls: 'btn-sm' }),
    )
  }
  let graded = false
  function grade(ok) {
    if (graded) return
    graded = true
    store.mutate((p) => {
      const mk = p.mistakes.find((x) => x.id === cur.id)
      if (!mk) return
      if (ok) {
        mk.box = (mk.box || 0) + 1
        if (mk.box >= SRS_DAYS.length) p.mistakes = p.mistakes.filter((x) => x.id !== cur.id)
        else mk.due = Date.now() + SRS_DAYS[mk.box] * 86400000
      } else {
        mk.box = 0
        mk.due = Date.now() + SRS_DAYS[0] * 86400000
      }
    })
    store.activity('puzzle')
    clear(acts).append(btn('Siguiente', () => {
      graded = false
      load()
    }, { primary: true, icon: 'next' }))
  }
  board.opts.onMove = async (from, to, promo) => {
    const c = new Chess(cur.fen)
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
    status.textContent = 'Comprobando con el motor…'
    const eng = await engines.analysis()
    const q = await analyzeMoveQuick(eng, { fenBefore: cur.fen, uci: from + to + (m.promotion || ''), depth: 14 })
    const ok = q && (q.loss <= 0.03 || ['best', 'great', 'brilliant'].includes(q.cls))
    if (q) board.setBadges([{ sq: to, kind: q.cls, html: CLS_GLYPH[q.cls] }])
    playSound(ok ? 'correct' : 'wrong')
    status.textContent = ok ? `¡Bien! ${m.san} es ${CLASSES[q.cls].label.toLowerCase()}.` : `${m.san} tampoco convence (${q ? CLASSES[q.cls].label.toLowerCase() : '?'}).`
    if (!ok) {
      const b = uciToMove(cur.best)
      board.setArrows([{ from: b.from, to: b.to, color: 'best' }])
      clear(feedback).appendChild(h('p.muted', 'La flecha verde muestra la jugada del motor. Volverá a salir en el repaso de mañana.'))
    }
    grade(ok)
  }
  load()
}
