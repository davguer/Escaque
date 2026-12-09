// Home: the coach's dashboard — daily plan, progress, weaknesses and the
// study method behind them. Includes first-run onboarding.
import { h, clear, plural, mdToDom, todayStr } from '../core/util.js'
import { METHODS, SYNTHESIS } from '../content/methods.js'
import { app } from '../app.js'
import { store } from '../core/store.js'
import { coachAvatar, btn, modal, botAvatar, progressBar, toast, miniBoard } from '../ui/components.js'
import { recommendedBot } from './play.js'
import { TAG_ES, openCoachChat, aiEnabled, COACH_NAME } from './coach.js'
import { nextLesson, LESSONS, STEPS } from '../content/lessons.js'
import { ICONS } from '../ui/icons.js'
import { inClaude } from '../core/caps.js'
import { TIME_CONTROLS } from '../logic/session.js'
import { runPlacement, placementResult, applyPlacement } from './placement.js'
import { SELF_REASONS, SELF_TIPS } from '../logic/selfreview.js'
import { DRILLS } from '../content/drills.js'
import { loadPuzzles, puzzlesData, dailyPuzzle } from '../ui/puzzle.js'
import { Chess, uciToMove } from '../core/chess.js'

export const LEVEL_START = {
  cero: { bot: 300, puzzle: 600, step: 1 },
  basico: { bot: 500, puzzle: 750, step: 1 },
  'a-veces': { bot: 750, puzzle: 900, step: 2 },
  nivel: { bot: 1000, puzzle: 1100, step: 3 },
}

// what to do about each recurring mistake
const TAG_ACTION = {
  pieza_colgada: { lesson: 'p2-2', theme: 'hangingPiece', text: 'Antes de cada jugada, cuenta atacantes y defensores de tus piezas.' },
  material_perdido: { lesson: 'p2-3', theme: 'fork', text: 'Aplica la comprobación de seguridad: jaques, capturas y amenazas del rival.' },
  mate_permitido: { lesson: 'p2-4', theme: 'mateIn1', text: 'Practica patrones de mate para reconocerlos también en defensa.' },
  mate_perdido: { lesson: 'p3-6', theme: 'mateIn2', text: 'Haz problemas de mate en 2 a diario.' },
  tactica_perdida: { lesson: 'p3-1', theme: 'fork', text: 'Busca siempre tus jugadas forzantes: jaques, capturas y amenazas.' },
  pieza_no_capturada: { lesson: 'p2-2', theme: 'hangingPiece', text: 'Cuando tu rival mueve, pregúntate qué ha dejado sin defender.' },
  horquilla_permitida: { lesson: 'p3-1', theme: 'fork', text: 'Vigila las casillas desde las que un caballo atacaría dos piezas.' },
  clavada_permitida: { lesson: 'p3-2', theme: 'pin', text: 'No alinees rey y dama con un alfil o torre rival.' },
  enfilada_permitida: { lesson: 'p3-3', theme: 'skewer', text: 'Cuidado con las piezas valiosas en la misma línea.' },
  descubierta_permitida: { lesson: 'p3-4', theme: 'discoveredAttack', text: 'Mira qué líneas se abren cuando se mueve una pieza rival.' },
  ataque_doble_permitido: { lesson: 'p3-1', theme: 'fork', text: 'Antes de mover, mira todas las amenazas de la siguiente jugada rival.' },
  apertura_dama_pronto: { lesson: 'p2-1', theme: null, text: 'Desarrolla caballos y alfiles antes de sacar la dama.' },
  apertura_desarrollo: { lesson: 'p2-1', theme: null, text: 'Cada pieza una vez y hacia el centro; después, enroca.' },
  apertura_peones: { lesson: 'p2-1', theme: null, text: 'En la apertura, mueve sobre todo los peones centrales.' },
  apertura_rey: { lesson: 'p2-1', theme: null, text: 'No muevas el rey hasta enrocar.' },
  enroque_tardio: { lesson: 'p2-1', theme: null, text: 'Enroca en las primeras diez jugadas.' },
  final_rey_pasivo: { lesson: 'p4-3', theme: 'pawnEndgame', text: 'En los finales, centraliza el rey.' },
  posicional: { lesson: 'p5-2', theme: null, text: 'Antes de un plan, compara los desequilibrios de la posición.' },
  pareja_alfiles: { lesson: 'p5-4', theme: null, text: 'No cambies un alfil por un caballo sin un motivo concreto.' },
}

// lesson that trains each self-diagnosed problem
const SELF_LESSON = { amenaza: 'p2-3', tactica: 'p3-1', calculo: 'p6-6', plan: 'p5-7', apertura: 'p2-1', final: 'p4-3', prisa: 'p5-1' }

export function mount(root) {
  const view = h('div.view')
  root.appendChild(view)
  const p = store.profile
  if (!p.onboarded) {
    renderOnboarding(view)
    return { unmount() {} }
  }
  render(view)
  const off = store.on((w) => {
    if (w === 'profile' && view.isConnected) {
      // profile replaced by the synced copy: re-render
      if (store.profile !== p) {
        clear(view)
        render(view)
      }
    }
  })
  return { unmount: off }
}

function greeting() {
  const hr = new Date().getHours()
  return hr < 6 ? 'Buenas noches' : hr < 14 ? 'Buenos días' : hr < 21 ? 'Buenas tardes' : 'Buenas noches'
}

function render(view) {
  const p = store.profile
  const d = store.touchDaily()
  const rec = recommendedBot()
  const nl = nextLesson()
  const name = p.name ? ', ' + p.name : ''
  view.appendChild(
    h(
      'div.home-hero',
      h(
        'div.coach.coach-hero',
        coachAvatar(),
        h(
          'div.coach-say',
          h('h2', `${greeting()}${name}`),
          h('p', coachMessage(p, d)),
          h(
            'div.btn-row',
            { style: { marginTop: '10px' } },
            btn('Pregúntale a tu coach', () => openCoachChat(), { icon: 'sparkle', primary: aiEnabled() }),
            btn('Cómo trabajamos', () => methodModal(), { icon: 'info' }),
          ),
        ),
      ),
      h(
        'div.hero-stats',
        stat(p.ratings.bot.r, 'Elo contra bots', p.ratings.bot.n < 5 ? 'provisional' : null),
        stat(Math.round(p.ratings.puzzle.r), 'Táctica'),
        stat(p.streak.cur, p.streak.cur === 1 ? 'día de racha' : 'días de racha'),
        stat(Object.values(p.lessons).filter((l) => l.done).length + '/' + LESSONS.length, 'lecciones'),
      ),
    ),
  )
  // daily plan
  const plan = h('div.card.plan')
  view.appendChild(h('h3.section-title', 'Tu plan de hoy'))
  view.appendChild(plan)
  const tasks = [
    {
      done: d.puzzles >= 10,
      icon: 'puzzle',
      title: 'Táctica: 10 problemas',
      sub: `Llevas ${Math.min(d.puzzles, 10)} de 10. Reconocer patrones es la base`,
      progress: Math.min(100, d.puzzles * 10),
      action: () => app.navigate('puzzles', { mode: 'rated' }),
      label: 'Resolver',
    },
    {
      done: d.game,
      icon: 'play',
      title: `Una partida lenta contra ${rec.name} (${rec.elo})`,
      sub: 'Con 15 + 10 tienes tiempo para revisar jaques, capturas y amenazas en cada jugada',
      action: () => {
        store.update({ playPrefs: { ...(store.profile.playPrefs || {}), botId: rec.id, tc: '15+10' } })
        app.navigate('play', { setup: true, botId: rec.id })
      },
      label: 'Jugar',
      avatar: botAvatar(rec, 'sm'),
    },
    {
      done: d.review,
      icon: 'analysis',
      title: 'Revisa tu última partida',
      sub: 'Analizar tus propias partidas es de lo que más hace mejorar',
      action: async () => {
        const games = await store.listGames(5)
        const g = games.find((x) => !x.reviewed) || games[0]
        if (g) app.navigate('review', { id: g.id })
        else toast('Aún no has jugado ninguna partida.')
      },
      label: 'Revisar',
    },
    {
      done: d.lesson,
      icon: 'lessons',
      title: nl ? `Lección: ${nl.title}` : 'Repasa una lección',
      sub: nl ? `${STEPS[nl.step - 1].title}. Unos ${nl.minutes} min` : 'Has completado el temario: repasa la que quieras',
      action: () => app.navigate('lessons', nl ? { lesson: nl.id } : {}),
      label: 'Estudiar',
    },
  ]
  // optional extra: the next drill without three stars (technique against the engine)
  const nd = DRILLS.find((x) => (((p.drills || {})[x.id] || {}).stars || 0) < 3)
  if (nd) {
    tasks.push({
      done: !!d.practice,
      optional: true,
      icon: 'target',
      title: `Extra: práctica «${nd.title}»`,
      sub: 'Opcional. Técnica contra el motor: mates y finales que hay que saber hacer sin pensar',
      action: () => app.navigate('practice', { drill: nd.id }),
      label: 'Practicar',
    })
  }
  const doneCount = tasks.filter((t) => t.done && !t.optional).length
  const required = tasks.filter((t) => !t.optional).length
  plan.appendChild(h('div.spread', h('span.muted', `${doneCount} de ${required} completadas`), progressBar((doneCount / required) * 100)))
  for (const t of tasks) {
    plan.appendChild(
      h(
        'div.task' + (t.done ? '.done' : ''),
        h('span.task-check', { html: t.done ? ICONS.check : ICONS[t.icon] }),
        h('div.task-txt', h('strong', t.title), h('span.muted', t.sub)),
        t.avatar || null,
        btn(t.done ? 'Otra vez' : t.label, t.action, { primary: !t.done, cls: 'btn-sm' }),
      ),
    )
  }
  // the week at a glance (activity log) and the puzzle of the day
  view.appendChild(h('div.home-row', weekCard(p), dailyCard(p)))
  // weaknesses
  const tags = Object.entries(p.stats.tags || {})
    .filter(([k]) => TAG_ACTION[k])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  view.appendChild(h('h3.section-title', 'En qué fijarte'))
  const weak = h('div.grid.grid-3')
  view.appendChild(weak)
  const hasSelf = Object.values(p.stats.selfReasons || {}).some((n) => n >= 2)
  if (!tags.length && !hasSelf) {
    weak.appendChild(
      h(
        'div.card',
        h('strong', 'Aún no te conozco lo suficiente'),
        h('p.muted', 'Juega y revisa un par de partidas: detectaré qué errores repites y te propondré lecciones y problemas para corregirlos.'),
      ),
    )
  }
  for (const [tag, n] of tags) {
    const a = TAG_ACTION[tag]
    const lesson = LESSONS.find((l) => l.id === a.lesson)
    weak.appendChild(
      h(
        'div.card.weak',
        h('div.spread', h('strong', capital(TAG_ES[tag] || tag)), h('span.chip.pill-warn.num', plural(n, 'vez', 'veces'))),
        h('p.muted', a.text),
        h(
          'div.btn-row',
          lesson ? btn('Lección', () => app.navigate('lessons', { lesson: lesson.id }), { cls: 'btn-sm' }) : null,
          a.theme ? btn('Problemas', () => app.navigate('puzzles', { mode: 'themes', theme: a.theme }), { cls: 'btn-sm' }) : null,
        ),
      ),
    )
  }
  // what the student says about their own mistakes (self-review)
  const self = Object.entries(p.stats.selfReasons || {})
    .filter(([k, n]) => SELF_REASONS[k] && n >= 2)
    .sort((a, b) => b[1] - a[1])[0]
  if (self) {
    const [k, n] = self
    const lessonId = SELF_LESSON[k]
    const lesson = lessonId ? LESSONS.find((l) => l.id === lessonId) : null
    weak.appendChild(
      h(
        'div.card.weak',
        h('div.spread', h('strong', 'Tu autoanálisis'), h('span.chip.num', plural(n, 'vez', 'veces'))),
        h('p', `Sueles decir: «${SELF_REASONS[k]}».`),
        h('p.muted', SELF_TIPS[k]),
        h(
          'div.btn-row',
          lesson ? btn('Lección', () => app.navigate('lessons', { lesson: lesson.id }), { cls: 'btn-sm' }) : null,
          k === 'apertura' ? btn('Aperturas', () => app.navigate('openings', {}), { cls: 'btn-sm' }) : null,
        ),
      ),
    )
  }
  // mistakes to retry
  const due = (p.mistakes || []).filter((m) => (m.due || 0) <= Date.now())
  if (due.length) {
    weak.appendChild(
      h(
        'div.card.weak',
        h('div.spread', h('strong', 'Tus errores, convertidos en problemas'), h('span.chip.num', String(due.length))),
        h('p.muted', 'Posiciones de tus partidas donde fallaste. Repetirlas a intervalos crecientes fija la lección.'),
        btn('Repasar', () => app.navigate('puzzles', { mode: 'review' }), { cls: 'btn-sm', primary: true }),
      ),
    )
  }
  view.appendChild(h('h3.section-title', 'Accesos rápidos'))
  view.appendChild(
    h(
      'div.grid.grid-3',
      quick('play', 'Jugar', 'Bots de 250 a 3190', () => app.navigate('play', { setup: true })),
      quick('puzzle', 'Táctica', 'Problemas, temas y ciclos', () => app.navigate('puzzles', {})),
      quick('target', 'Prácticas', 'Mates y finales contra el motor', () => app.navigate('practice', {})),
      quick('lessons', 'Lecciones', '6 pasos, del repaso a la táctica avanzada', () => app.navigate('lessons', {})),
      quick('openings', 'Aperturas', 'Repertorio y entrenador de líneas', () => app.navigate('openings', {})),
      quick('analysis', 'Análisis', 'Tablero libre con Stockfish', () => app.navigate('analysis', {})),
    ),
  )
}

const WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

function weekCard(p) {
  const log = p.log || {}
  const days = []
  for (let k = 6; k >= 0; k--) {
    const d = new Date()
    d.setDate(d.getDate() - k)
    const key = todayStr(d)
    const L = log[key] || {}
    const score = (L.puzzle || 0) + 5 * (L.game || 0) + 4 * (L.review || 0) + 5 * (L.lesson || 0) + 3 * (L.practice || 0)
    days.push({ key, wd: WD[d.getDay()], L, score, today: k === 0 })
  }
  const active = days.filter((x) => x.score > 0).length
  const sum = (k) => days.reduce((a, x) => a + (x.L[k] || 0), 0)
  const max = Math.max(10, ...days.map((x) => x.score))
  const bars = h('div.week-bars')
  for (const x of days) {
    const title = x.score
      ? `${x.L.puzzle || 0} problemas, ${x.L.game || 0} partidas, ${x.L.review || 0} revisiones, ${x.L.lesson || 0} lecciones, ${x.L.practice || 0} prácticas`
      : 'Sin actividad'
    bars.appendChild(
      h(
        'div.week-day' + (x.today ? '.today' : ''),
        { title },
        h('div.week-bar', h('span', { style: { height: `${Math.round((x.score / max) * 100)}%` } })),
        h('span.week-wd', x.wd),
      ),
    )
  }
  const msg =
    active >= 5
      ? '¡Semana muy constante! Así es como se mejora de verdad.'
      : active >= 3
        ? 'Buena semana. Intenta llegar a cinco días: rinde más un poco cada día que mucho de golpe.'
        : active >= 1
          ? 'Esta semana has entrenado poco. Diez minutos de táctica al día ya marcan la diferencia.'
          : 'Empieza hoy: con diez minutos basta.'
  return h(
    'div.card.week',
    h('div', h('strong', 'Tu semana'), h('p.muted', msg), h('p.faint.small.num', `${active} de 7 días · ${sum('puzzle')} problemas · ${sum('game')} partidas · ${sum('review')} revisiones · ${sum('lesson')} lecciones · ${sum('practice')} prácticas`)),
    bars,
  )
}

function dailyCard(p) {
  const boardBox = h('div.daily-board')
  const acts = h('div.btn-row')
  const card = h('div.card.daily', h('div', h('strong', 'Problema del día'), h('p.muted', 'Uno nuevo cada día, cerca de tu nivel.'), acts), boardBox)
  loadPuzzles()
    .then(() => {
      if (!card.isConnected) return
      const d = store.touchDaily()
      let pz = d.dailyPuzzle ? puzzlesData().find((x) => x.id === d.dailyPuzzle) : null
      if (!pz) {
        pz = dailyPuzzle(Math.round(p.ratings.puzzle.r), todayStr())
        if (pz) store.mutate((pr) => (pr.daily.dailyPuzzle = pz.id))
      }
      if (!pz) return
      const c = new Chess(pz.fen)
      c.move(uciToMove(pz.moves[0]))
      boardBox.appendChild(miniBoard(c.fen(), c.turn()))
      acts.append(
        d.dailyDone ? h('span.chip' + (d.dailyOk ? '.pill-ok' : ''), d.dailyOk ? 'Resuelto hoy' : 'Intentado hoy') : h('span.chip.num', `Dificultad ${pz.rating}`),
        btn(d.dailyDone ? 'Ver otra vez' : 'Resolver', () => app.navigate('puzzles', { mode: 'rated', daily: true }), { primary: !d.dailyDone, cls: 'btn-sm', icon: 'puzzle' }),
      )
    })
    .catch(() => {})
  return card
}

function quick(icon, title, sub, onClick) {
  return h('button.quick', { type: 'button', on: { click: onClick } }, h('span.quick-ico', { html: ICONS[icon] }), h('span', h('strong', title), h('span.muted', sub)))
}

function stat(v, k, note) {
  return h('div.stat', h('span.v', String(v)), h('span.k', k + (note ? ` · ${note}` : '')))
}

function capital(t) {
  return t ? t[0].toUpperCase() + t.slice(1) : t
}

function coachMessage(p, d) {
  const games = p.stats.w + p.stats.d + p.stats.l
  if (games === 0) return 'Empezamos. Te propongo un plan sencillo para cada día: un poco de táctica, una partida lenta, revisarla conmigo y una lección. Constancia antes que maratones.'
  if (!d.puzzles && !d.game) return 'Hoy toca entrenar. Empieza por los problemas para calentar la vista táctica y luego juega una partida con calma.'
  if (d.game && !d.review) return 'Ya has jugado hoy. Ahora lo más valioso: revisar la partida conmigo y entender tus errores.'
  if (d.puzzles >= 10 && d.game && d.review) return '¡Plan del día completado! Si te apetece más, una lección o un ciclo de táctica rematan la sesión.'
  return 'Buen trabajo. Sigue con el plan: cada tarea entrena una parte distinta de tu juego.'
}

export function methodModal() {
  const body = h('div.stack.methods')
  body.appendChild(
    h(
      'p.muted',
      'No hay un único método milagroso: los entrenadores y la investigación coinciden en combinar varias cosas con constancia. Este es el sistema que sigo contigo, y de dónde sale cada parte.',
    ),
  )
  const syn = h('div.method-syn')
  for (const [k, v] of SYNTHESIS) syn.append(h('strong', k), h('span.muted', v))
  body.appendChild(syn)
  body.appendChild(h('h4', 'Los métodos, uno a uno'))
  for (const m of METHODS) {
    const det = h(
      'details.method',
      h('summary', h('span.method-title', m.title), h('span.method-who.faint', m.who)),
      h('div.method-body', mdToDom(m.body), h('div.method-app', h('strong', 'En Escaque: '), m.app)),
    )
    if (m.sources.length) {
      const src = h('p.faint.small', 'Para saber más: ')
      m.sources.forEach((s, i) => {
        if (i) src.append(' · ')
        src.appendChild(h('a', { href: s.u, target: '_blank', rel: 'noopener' }, s.t))
      })
      det.lastChild.appendChild(src)
    }
    body.appendChild(det)
  }
  body.appendChild(h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, 'Más referencias en Perfil → Créditos.'))
  const m = modal({ title: 'Cómo trabajamos', body, wide: true, actions: [{ label: 'Entendido', primary: true }] })
  m.box.classList.add('methods-modal')
}

function renderOnboarding(view) {
  const p = store.profile
  const state = { level: p.level || 'a-veces', name: p.name || '' }
  const card = h('div.card.onboard')
  view.appendChild(card)
  card.appendChild(h('div.coach', coachAvatar(), h('div.coach-say', h('h2', 'Bienvenido a Escaque'), h('p', `Soy ${COACH_NAME}, tu entrenadora. Antes de empezar, cuéntame un poco de ti para preparar tu plan.`))))
  const nameIn = h('input.input#onb-name', { type: 'text', value: state.name, placeholder: 'Opcional', maxlength: 30, on: { input: (e) => (state.name = e.target.value) } })
  card.appendChild(h('div.field', h('label', { for: 'onb-name' }, '¿Cómo quieres que te llame?'), nameIn))
  const levels = [
    ['cero', 'Empiezo de cero', 'No sé mover las piezas.'],
    ['basico', 'Sé mover las piezas', 'Pero he jugado poco.'],
    ['a-veces', 'Juego a veces', 'Conozco el enroque y los mates básicos.'],
    ['nivel', 'Tengo algo de nivel', 'Unos 800+ de Elo en alguna web.'],
  ]
  const lv = h('div.level-pick')
  for (const [k, t, s] of levels) {
    lv.appendChild(
      h(
        'button.level-opt',
        {
          type: 'button',
          'aria-pressed': String(state.level === k),
          dataset: { k },
          on: {
            click: () => {
              state.level = k
              for (const b of lv.children) b.setAttribute('aria-pressed', String(b.dataset.k === k))
            },
          },
        },
        h('strong', t),
        h('span.muted', s),
      ),
    )
  }
  card.appendChild(h('div.field', h('span.label', '¿Cuál es tu nivel?'), lv))
  card.appendChild(
    h(
      'p.muted',
      'La app funciona así: juegas contra bots que se adaptan a tu Elo, revisas cada partida jugada a jugada y entrenas con problemas y lecciones. ' + (inClaude ? 'Todo se guarda en tu cuenta de Claude, solo para ti.' : 'Todo se guarda en este navegador, solo para ti.'),
    ),
  )
  const basics = (onboarded) => {
    const st = LEVEL_START[state.level]
    store.update(
      {
        name: state.name.trim().slice(0, 30),
        level: state.level,
        onboarded,
        ratings: { bot: { r: st.bot, n: 0, hist: [] }, puzzle: { r: st.puzzle, rd: 300, n: 0, hist: [] } },
        startStep: st.step,
      },
      { immediate: true },
    )
  }
  const start = () => {
    clear(view)
    render(view)
  }
  const testBox = h(
    'div.placement-offer',
    h('div', h('strong', '¿Ajustamos tu nivel con una prueba?'), h('p.muted', 'Diez problemas de táctica que se adaptan a tus respuestas (unos 5 minutos). Con el resultado ajusto el Elo de tus primeros rivales y el paso por el que empezar.')),
    btn(
      'Hacer la prueba de nivel',
      () => {
        basics(false)
        const prior = LEVEL_START[state.level].puzzle
        runPlacement(view, {
          prior,
          onDone: (res) => {
            clear(view)
            view.appendChild(
              placementResult(res, [
                {
                  label: 'Aplicar y empezar',
                  primary: true,
                  icon: 'check',
                  onClick: () => {
                    applyPlacement(res)
                    store.update({ onboarded: true }, { immediate: true })
                    start()
                  },
                },
                {
                  label: 'Empezar sin aplicarlo',
                  onClick: () => {
                    store.update({ onboarded: true }, { immediate: true })
                    start()
                  },
                },
              ]),
            )
          },
          onSkip: () => {
            store.update({ onboarded: true }, { immediate: true })
            start()
          },
        })
      },
      { icon: 'puzzle' },
    ),
  )
  card.appendChild(testBox)
  const syncTest = () => (testBox.hidden = state.level === 'cero')
  lv.addEventListener('click', syncTest)
  syncTest()
  card.appendChild(
    btn(
      'Empezar',
      () => {
        basics(true)
        start()
      },
      { primary: true, cls: 'btn-lg' },
    ),
  )
}
