// Placement test («prueba de nivel»): ten tactics problems chosen adaptively.
// The tactics rating is estimated with the usual logistic (Elo) model:
//   P(solve) = 1 / (1 + 10^((puzzleRating − r) / 400))
// and a weak prior centred on the declared level (maximum a posteriori over a grid).
// From it we suggest a starting Elo for the bots and the lesson step to start from.
import { h, clear } from '../core/util.js'
import { store } from '../core/store.js'
import { Board } from '../ui/board.js'
import { PuzzleRunner, loadPuzzles } from '../ui/puzzle.js'
import { btn, coachAvatar, progressBar, sanNode } from '../ui/components.js'
import { COACH_NAME } from './coach.js'

const N = 10
const PRIOR_SD = 350

export function estimateRating(results, prior) {
  let best = prior
  let bestLp = -Infinity
  for (let r = 300; r <= 2600; r += 10) {
    let lp = -((r - prior) ** 2) / (2 * PRIOR_SD * PRIOR_SD)
    for (const { rating, ok } of results) {
      const p = 1 / (1 + Math.pow(10, (rating - r) / 400))
      lp += Math.log(ok ? p : 1 - p)
    }
    if (lp > bestLp) {
      bestLp = lp
      best = r
    }
  }
  return best
}

/** Suggestions derived from the estimated tactics rating. */
export function placementAdvice(r) {
  const bot = Math.max(250, Math.min(2000, Math.round((r - 250) / 50) * 50))
  const step = r < 850 ? 1 : r < 1200 ? 2 : r < 1500 ? 3 : 4
  return { bot, step }
}

/**
 * Runs the test inside `root`. opts: {prior, onDone(result|null), applyLabel, skipLabel}
 * result = {r, solved, n, bot, step}
 */
export function runPlacement(root, { prior = 900, onDone, onSkip, skipLabel = 'Saltar la prueba' } = {}) {
  clear(root)
  const wrap = h('div.placement')
  root.appendChild(wrap)
  const head = h('div.coach', coachAvatar(), h('div.coach-say', h('h2', 'Prueba de nivel'), h('p', `Diez problemas de táctica que se adaptan a cómo los resuelves: si aciertas, el siguiente es más difícil; si fallas, más fácil. No hay pistas ni tiempo límite: piensa cada uno como en una partida. Si no ves nada, pulsa «No lo sé»; también es información útil para ${COACH_NAME}.`)))
  wrap.appendChild(head)
  const stage = h('div.stage')
  const col = h('div.board-col')
  const stack = h('div.board-stack')
  const boardEl = h('div')
  stack.append(boardEl)
  col.appendChild(stack)
  const side = h('div.side')
  stage.append(col, side)
  wrap.appendChild(stage)
  const s = store.profile.settings
  const board = new Board(boardEl, { coords: s.coords, animation: s.animation, showDests: s.showDests, autoQueen: s.autoQueen })
  const panel = h('div.panel.panel-grow')
  const body = h('div.panel-body.stack')
  panel.appendChild(body)
  side.appendChild(panel)
  const counter = h('strong.num')
  const bar = progressBar(0)
  const prompt = h('h3')
  const status = h('p.muted')
  const feedback = h('div')
  const acts = h('div.btn-row')
  body.append(h('div.spread', counter, h('span.faint', 'Prueba de nivel')), bar, prompt, status, feedback, acts)

  const results = []
  const used = new Set()
  let pool = []
  let current = null
  let finished = false
  const runner = new PuzzleRunner(board, {
    onState: (st, d) => {
      if (finished) return
      if (st === 'ready') {
        prompt.textContent = runner.playerColor === 'w' ? 'Juegan blancas' : 'Juegan negras'
        status.textContent = 'Encuentra la mejor jugada.'
      } else if (st === 'good') status.textContent = '¡Bien! Sigue…'
      else if (st === 'wrong') {
        clear(status).append(sanNode(d.san, runner.playerColor), ' no era la solución.')
        record(false)
        runner.showSolution()
      } else if (st === 'solved') {
        if (!current.recorded) record(!d.failed)
        board.disableMoves()
        status.textContent = '¡Resuelto!'
        nextBtn()
      } else if (st === 'shown') {
        board.disableMoves()
        status.appendChild(document.createTextNode(' Esta era la solución.'))
        nextBtn()
      }
    },
  })

  function record(ok) {
    if (!current || current.recorded) return
    current.recorded = true
    results.push({ rating: current.pz.rating, ok })
  }

  function nextBtn() {
    clear(acts).appendChild(btn(results.length >= N ? 'Ver el resultado' : 'Siguiente', () => next(), { primary: true, icon: 'next' }))
    const b = acts.querySelector('button')
    b && b.focus()
  }

  function pick(target) {
    const cand = pool.filter((p) => !used.has(p.id) && Math.abs(p.rating - target) <= 60)
    let list = cand
    if (!list.length) list = pool.filter((p) => !used.has(p.id)).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 5)
    return list[Math.floor(Math.random() * list.length)]
  }

  function next() {
    if (results.length >= N) return finish()
    const est = results.length ? estimateRating(results, prior) : prior - 100
    const pz = pick(est)
    if (!pz) return finish()
    used.add(pz.id)
    current = { pz, recorded: false }
    counter.textContent = `Problema ${results.length + 1} de ${N}`
    bar.set((results.length / N) * 100)
    clear(feedback)
    clear(acts).append(
      btn('No lo sé', () => {
        record(false)
        clear(status).append('Sin problema: así sé por dónde empezar.')
        runner.showSolution()
      }, { icon: 'eye' }),
      btn(skipLabel, () => {
        finished = true
        onSkip && onSkip()
      }, { cls: 'btn-ghost' }),
    )
    runner.load(pz)
  }

  function finish() {
    finished = true
    const r = estimateRating(results, prior)
    const solved = results.filter((x) => x.ok).length
    const adv = placementAdvice(r)
    onDone && onDone({ r, solved, n: results.length, ...adv })
  }

  loadPuzzles()
    .then((all) => {
      // short problems (one or two moves of the player) measure pattern recognition best
      pool = all.filter((p) => p.moves.length <= 4 && !p.themes.includes('long') && !p.themes.includes('veryLong'))
      next()
    })
    .catch(() => {
      clear(body).appendChild(h('div.empty', h('p', 'No he podido cargar los problemas.'), btn('Volver', () => onSkip && onSkip(), { primary: true })))
    })
  return {
    destroy() {
      finished = true
    },
  }
}

/** Card with the result of the test. actions: [{label, primary, onClick}] */
export function placementResult(res, actions) {
  const stepTxt = ['', 'el Paso 1 (fundamentos)', 'el Paso 2 (primeros principios)', 'el Paso 3 (táctica básica)', 'el Paso 4 (finales esenciales)'][res.step]
  const card = h(
    'div.card.stack.placement-result',
    h('div.coach', coachAvatar(), h('div.coach-say', h('h2', 'Resultado de la prueba'), h('p', `Has resuelto ${res.solved} de ${res.n} problemas.`))),
    h(
      'div.hero-stats',
      h('div.stat', h('span.v.num', String(res.r)), h('span.k', 'táctica estimada')),
      h('div.stat', h('span.v.num', String(res.bot)), h('span.k', 'Elo inicial contra bots')),
      h('div.stat', h('span.v.num', String(res.step)), h('span.k', 'paso para empezar')),
    ),
    h(
      'p.muted',
      `Te propongo empezar por ${stepTxt}. Puedes abrir cualquier lección cuando quieras: el plan diario te irá proponiendo la siguiente. Diez problemas son pocos para medir con precisión, así que tómalo como un punto de partida: tus puntuaciones se ajustan solas en cuanto juegues y entrenes.`,
    ),
  )
  const row = h('div.btn-row')
  for (const a of actions) row.appendChild(btn(a.label, a.onClick, { primary: a.primary, icon: a.icon }))
  card.appendChild(row)
  return card
}

/** Apply a result to the profile. Bot Elo only while it is still provisional. */
export function applyPlacement(res) {
  const p = store.profile
  const patch = {
    startStep: res.step,
    placement: { date: Date.now(), r: res.r, solved: res.solved, n: res.n },
    ratings: { puzzle: { r: res.r, rd: Math.min(p.ratings.puzzle.rd || 300, 220) } },
  }
  if ((p.ratings.bot.n || 0) < 5) patch.ratings.bot = { r: res.bot }
  store.update(patch, { immediate: true })
}
