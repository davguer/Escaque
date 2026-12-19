// AI coach ("Caïssa"): a chat with Claude through the artifact `sample`
// capability. Claude can call page tools to check lines with Stockfish and
// to draw on a small board, so it does not have to guess chess variations.
import { h, clear, mdToDom } from '../core/util.js'
import { store } from '../core/store.js'
import { caps, useCap } from '../core/caps.js'
import { engines } from '../core/engine.js'
import { evalPosition } from '../logic/analyze.js'
import { Chess, safeChess, pvToSan, uciToMove } from '../core/chess.js'
import { toWhite } from '../core/uci.js'
import { fmtScore, CLASSES } from '../logic/classify.js'
import { Board } from '../ui/board.js'
import { modal, toast, coachAvatar, btn, iconBtn, sanText } from '../ui/components.js'
import { ICONS } from '../ui/icons.js'
import { faqAnswer, FAQ_SUGGESTIONS } from '../content/faq.js'
import { glossaryLookup, GLOSSARY } from '../content/glossary.js'
import { SELF_REASONS } from '../logic/selfreview.js'
import { LESSONS, STEPS, COURSES, lessonsDone } from '../content/lessons.js'
import { DRILLS } from '../content/drills.js'

export const COACH_NAME = 'Caïssa'

const LEVEL_TXT = {
  cero: 'está empezando desde cero',
  basico: 'sabe mover las piezas pero ha jugado poco',
  'a-veces': 'juega a veces: conoce el enroque y los mates básicos',
  nivel: 'tiene algo de nivel (unos 800+ de Elo online)',
}

let declined = false

export async function getSample() {
  if (declined) return null
  if (!store.profile.settings.coachAI) return null
  return caps.sample || (await useCap('sample'))
}

export function aiEnabled() {
  // hidden when the view cannot reach Claude (e.g. outside claude.ai)
  if (caps.ready && !caps.sample) return false
  return store.profile.settings.coachAI && !declined
}

function notationRule() {
  const n = store.profile.settings.notation
  if (n === 'en') return 'Escribe las jugadas en notación algebraica inglesa (K, Q, R, B, N), que es la que usa el alumno.'
  return 'Escribe las jugadas en notación algebraica española: R (rey), D (dama), T (torre), A (alfil), C (caballo) y sin letra para los peones (por ejemplo Cf3, Axc4, O-O, exd5, e8=D).'
}

function studentSummary() {
  const p = store.profile
  const tags = Object.entries(p.stats.tags || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => `${TAG_ES[k] || k} (${v})`)
  return [
    `Nombre: ${p.name || 'no indicado'}.`,
    `Nivel declarado: ${LEVEL_TXT[p.level] || 'no indicado'}.`,
    `Elo estimado contra los bots de la app: ${p.ratings.bot.r} (${p.ratings.bot.n} partidas puntuables).`,
    `Puntuación de táctica: ${Math.round(p.ratings.puzzle.r)} (${p.puzzles.solved} problemas resueltos, ${p.puzzles.failed} fallados).`,
    `Partidas: ${p.stats.w} victorias, ${p.stats.d} tablas, ${p.stats.l} derrotas.`,
    `Lecciones completadas: ${lessonsDone(p)} de ${LESSONS.length}.`,
    ...COURSES.map((c) => `${c.title}: ${c.lessons.filter((l) => p.lessons[l.id] && p.lessons[l.id].done).length} de ${c.lessons.length} lecciones.`),
    tags.length ? `Errores más repetidos en sus partidas revisadas: ${tags.join(', ')}.` : 'Aún no hay suficientes partidas revisadas para detectar patrones de error.',
    `Racha de estudio: ${p.streak.cur} días.`,
    p.stats.selfReview && p.stats.selfReview.n ? `Autoanálisis: acierta cuál fue su mayor error en ${p.stats.selfReview.hit} de ${p.stats.selfReview.n} partidas revisadas.` : '',
    selfReasonsTxt(p),
    p.placement ? `Prueba de nivel inicial: ${p.placement.solved} de ${p.placement.n} problemas, táctica estimada ${p.placement.r}.` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

function lessonIndex() {
  return STEPS.map((st) => `  ${st.title}: ${LESSONS.filter((l) => l.step === st.n).map((l) => '«' + l.title + '»').join(', ')}.`)
}

function selfReasonsTxt(p) {
  const r = Object.entries(p.stats.selfReasons || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  return r.length ? `Motivos de error que más señala él mismo: ${r.map(([k, v]) => `${(SELF_REASONS[k] || k).toLowerCase()} (${v})`).join(', ')}.` : ''
}

export const TAG_ES = {
  pieza_colgada: 'dejar piezas sin defensa',
  material_perdido: 'perder material por táctica del rival',
  mate_permitido: 'permitir mates',
  mate_perdido: 'no ver mates',
  tactica_perdida: 'no ver tácticas propias',
  pieza_no_capturada: 'no capturar piezas indefensas',
  horquilla_permitida: 'permitir horquillas',
  clavada_permitida: 'permitir clavadas',
  enfilada_permitida: 'permitir enfiladas',
  descubierta_permitida: 'permitir ataques a la descubierta',
  ataque_doble_permitido: 'permitir ataques dobles',
  apertura_dama_pronto: 'sacar la dama pronto',
  apertura_desarrollo: 'desarrollo lento o desordenado',
  apertura_peones: 'jugadas de peón innecesarias en la apertura',
  apertura_rey: 'mover el rey en la apertura',
  enroque_tardio: 'enrocar tarde',
  final_rey_pasivo: 'rey pasivo en el final',
  posicional: 'decisiones posicionales mejorables',
  pareja_alfiles: 'ceder la pareja de alfiles',
  horquilla: 'horquillas no vistas',
  clavada: 'clavadas no vistas',
  enfilada: 'enfiladas no vistas',
  descubierta: 'descubiertas no vistas',
}

function instructions(context) {
  return [
    `Eres ${COACH_NAME}, la entrenadora de ajedrez personal del alumno dentro de la aplicación Escaque. Hablas en español de España, tuteas y explicas como una buena profesora de club: clara, cercana y concreta.`,
    '',
    'CÓMO ENSEÑAS',
    '- Respuestas breves (unas 120-200 palabras) salvo que el alumno pida más detalle.',
    '- Primero la idea, luego las jugadas. Relaciona lo que pasa con principios: centro, desarrollo, seguridad del rey, piezas indefensas, la revisión de jaques-capturas-amenazas antes de mover (Dan Heisman), las jugadas candidatas (Kotov) y, en el medio juego, los desequilibrios de Silman.',
    '- Cuando ayude, haz una pregunta para que el alumno piense (método socrático) y termina con un consejo o ejercicio concreto.',
    '- Adapta el nivel al alumno. Evita jerga sin explicarla.',
    '',
    'REGLAS DE VERACIDAD (muy importantes)',
    '- No inventes jugadas, variantes ni evaluaciones. Cualquier jugada o línea que menciones debe venir de los datos que te doy o haberla comprobado con la herramienta analizar_posicion.',
    '- Antes de afirmar que algo gana material, da mate o es un error, compruébalo con analizar_posicion.',
    '- Si no estás seguro de algo, dilo.',
    '- En las herramientas, las jugadas van en SAN inglesa (Nf3, exd5, O-O, e8=Q). ' + notationRule(),
    '- Puedes usar mostrar_en_tablero para dibujar flechas que ilustren tu explicación.',
    '',
    'LA APP (recomienda solo lo que existe, con su nombre exacto)',
    '- Jugar: bots de 250 a 3190 de Elo y Elo a medida, cada uno con sus aperturas favoritas (Lola: mate del Pastor; Irene: Londres y Caro-Kann; Sara: Escocesa y Siciliana; Bruno: gambitos; Noa: Española y Najdorf…); «modo entrenamiento» con valoración de cada jugada, «Ver amenazas», pistas y deshacer (no cuenta para el Elo).',
    '- Táctica: Entrenamiento (problemas puntuados y mezclados), Por temas, Contrarreloj, Ciclos (método Woodpecker) y Repaso (repetición espaciada de fallos y de errores de sus partidas).',
    `- Prácticas: posiciones para jugar contra Stockfish con un objetivo y estrellas: ${DRILLS.map((d) => '«' + d.title + '»').join(', ')}.`,
    '- Lecciones, en seis pasos:',
    ...lessonIndex(),
    '- Aperturas: repertorio con entrenador de líneas y guías a fondo (formación, planes, errores típicos y varias líneas) del Sistema Londres con blancas y de la Caro-Kann y la India de Rey con negras, y en la pestaña Cursos un curso interactivo del Sistema Londres en quince lecciones (formación, jugadas típicas, planes de medio juego, golpes tácticos, respuestas de las negras, ideas con h4, flanco de dama, maniobras de dama, finales, partidas modelo y los ejercicios del libro de de Prado). Análisis: tablero libre con Stockfish. Revisión de partidas con clasificación de jugadas, autoanálisis y «Reintentar».',
    '',
    'DATOS DEL ALUMNO',
    studentSummary(),
    context ? '\nCONTEXTO ACTUAL\n' + context : '',
  ].join('\n')
}

/** Tools the model can call from the page. */
function makeTools(ui) {
  return [
    {
      name: 'analizar_posicion',
      description:
        'Analiza una posición con Stockfish. Recibe un FEN y, opcionalmente, una lista de jugadas en SAN inglesa para jugar antes. Devuelve el FEN resultante, de quién es el turno y las mejores jugadas con su evaluación (en peones, desde el punto de vista de las blancas; M3 = mate en 3) y la línea principal en SAN.',
      inputSchema: {
        type: 'object',
        properties: {
          fen: { type: 'string', description: 'Posición en FEN' },
          jugadas: { type: 'array', items: { type: 'string' }, description: 'Jugadas en SAN inglesa a aplicar antes de analizar (opcional)' },
          multipv: { type: 'integer', minimum: 1, maximum: 3, description: 'Número de alternativas (1-3)' },
        },
        required: ['fen'],
      },
      async execute(input) {
        const c = safeChess(String(input.fen || ''))
        if (!c) throw new Error('FEN no válido')
        for (const san of Array.isArray(input.jugadas) ? input.jugadas : []) {
          let m = null
          try {
            m = c.move(String(san))
          } catch (e) {
            m = null
          }
          if (!m) throw new Error(`La jugada ${san} no es legal en esa posición`)
        }
        ui && ui.note('Comprobando con el motor…')
        const eng = await engines.analysis()
        const fen = c.fen()
        if (c.isCheckmate()) return { fen, turno: c.turn() === 'w' ? 'blancas' : 'negras', resultado: 'jaque mate' }
        if (c.isStalemate()) return { fen, resultado: 'ahogado (tablas)' }
        const ev = await evalPosition(eng, { fen, depth: 15, multipv: Math.max(1, Math.min(3, Number(input.multipv) || 2)) })
        return {
          fen,
          turno: c.turn() === 'w' ? 'blancas' : 'negras',
          mejores: ev.lines.map((l) => ({
            jugada: pvToSan(fen, [l.uci], 1)[0],
            evaluacion: fmtScore(toWhite(l.score, c.turn())),
            linea: pvToSan(fen, l.pv, 8),
          })),
        }
      },
    },
    {
      name: 'jugadas_legales',
      description: 'Devuelve la lista de jugadas legales (SAN inglesa) en una posición dada en FEN.',
      inputSchema: { type: 'object', properties: { fen: { type: 'string' } }, required: ['fen'] },
      execute(input) {
        const c = safeChess(String(input.fen || ''))
        if (!c) throw new Error('FEN no válido')
        return { turno: c.turn() === 'w' ? 'blancas' : 'negras', jugadas: c.moves() }
      },
    },
    {
      name: 'mostrar_en_tablero',
      description:
        'Muestra al alumno una posición en el tablero del chat con flechas y casillas resaltadas para ilustrar la explicación. Las flechas van de una casilla a otra (por ejemplo desde "g1" hasta "f3").',
      inputSchema: {
        type: 'object',
        properties: {
          fen: { type: 'string', description: 'Posición a mostrar (opcional: si falta, se usa la actual)' },
          flechas: {
            type: 'array',
            items: { type: 'object', properties: { desde: { type: 'string' }, hasta: { type: 'string' }, color: { type: 'string', enum: ['verde', 'rojo', 'azul', 'amarillo'] } }, required: ['desde', 'hasta'] },
          },
          casillas: { type: 'array', items: { type: 'string' } },
        },
      },
      execute(input) {
        if (!ui || !ui.showBoard) return 'No hay tablero disponible en esta vista.'
        const colors = { verde: 'best', rojo: 'red', azul: 'blue', amarillo: 'yellow' }
        const arrows = (Array.isArray(input.flechas) ? input.flechas : [])
          .filter((a) => /^[a-h][1-8]$/.test(a.desde) && /^[a-h][1-8]$/.test(a.hasta))
          .map((a) => ({ from: a.desde, to: a.hasta, color: colors[a.color] || 'best' }))
        const circles = (Array.isArray(input.casillas) ? input.casillas : []).filter((s) => /^[a-h][1-8]$/.test(s)).map((s) => ({ sq: s, color: 'yellow' }))
        const ok = ui.showBoard(input.fen ? String(input.fen) : null, arrows, circles)
        return ok ? 'Mostrado en el tablero.' : 'FEN no válido.'
      },
    },
    {
      name: 'perfil_alumno',
      description: 'Devuelve datos de progreso del alumno: Elo estimado, táctica, resultados, lecciones, errores más repetidos y últimas partidas.',
      async execute() {
        const games = await store.listGames(10)
        return {
          resumen: studentSummary(),
          ultimas_partidas: games.map((g) => ({
            fecha: new Date(g.date).toLocaleDateString('es-ES'),
            rival: `${g.bot ? g.bot.name : '?'} (${g.bot ? g.bot.elo : '?'})`,
            color: g.userColor === 'w' ? 'blancas' : 'negras',
            resultado: g.result,
            apertura: g.opening ? g.opening.es : null,
            precision: g.acc && g.acc[g.userColor] != null ? Math.round(g.acc[g.userColor]) : null,
          })),
        }
      },
    },
  ]
}

const ERR = {
  not_granted: 'Has decidido no permitir que el coach use Claude en esta app. El coach automático sigue funcionando.',
  sampling_disabled: 'Claude no está disponible para esta cuenta ahora mismo. El coach automático sigue funcionando.',
  rate_limited: 'Has llegado al límite de uso de Claude por ahora. Inténtalo más tarde; mientras, el coach automático sigue funcionando.',
  session_expired: 'Tu sesión ha caducado: vuelve a iniciar sesión en Claude.',
  refused: 'No he podido responder a eso. Prueba a preguntarlo de otra forma.',
  prompt_too_large: 'La conversación es demasiado larga. Empieza una nueva.',
  tools_unavailable: 'Esta vista no permite al coach usar el motor; responderé sin comprobar variantes.',
}

/**
 * Chat component. opts: {context, intro, seed (first question), board:{fen, arrows}, persist}
 * Returns {el, ask(text), destroy()}
 */
export function chatPanel(opts = {}) {
  const el = h('div.chat-wrap')
  const list = h('div.chat', { 'aria-live': 'polite' })
  const ta = h('textarea.input#coach-input', { rows: 2, placeholder: 'Pregunta lo que quieras: un plan, una apertura, por qué una jugada es mala…' })
  const sendB = h('button.btn.btn-primary', { type: 'button', html: ICONS.send, title: 'Enviar', 'aria-label': 'Enviar' })
  const stopB = h('button.btn', { type: 'button', html: ICONS.stop, title: 'Parar', 'aria-label': 'Parar', hidden: true })
  const inputRow = h('div.chat-input', ta, sendB, stopB)
  let boardBox = null
  let miniBoard = null
  if (opts.board) {
    boardBox = h('div.chat-board')
    el.appendChild(boardBox)
    miniBoard = new Board(boardBox, { interactive: false, orientation: opts.board.orientation || 'w', coords: true, animation: 120 })
    miniBoard.setPosition(opts.board.fen, { lastMove: opts.board.lastMove || null })
    if (opts.board.arrows) miniBoard.setArrows(opts.board.arrows)
  }
  el.append(list, inputRow)
  const turns = opts.persist ? [...(store.profile.coach.chat || [])] : []
  let ctl = null
  let busy = false
  const ui = {
    note(t) {
      if (currentAi) currentAi.tool.textContent = t
    },
    showBoard(fen, arrows, circles) {
      if (!miniBoard) return false
      if (fen) {
        if (!safeChess(fen)) return false
        miniBoard.setPosition(fen)
      }
      miniBoard.setArrows(arrows)
      miniBoard.setCircles(circles)
      return true
    },
  }
  let currentAi = null

  function addMsg(role, text) {
    const m = h('div.msg.' + (role === 'user' ? 'me' : 'ai'))
    if (role === 'user') m.textContent = text
    else m.appendChild(mdToDom(text))
    list.appendChild(m)
    m.scrollIntoView({ block: 'nearest' })
    return m
  }
  if (opts.intro) addMsg('assistant', opts.intro)
  for (const t of turns) addMsg(t.role, t.content)
  let suggest = null
  function showSuggestions() {
    if (opts.seed || opts.noSuggest) return
    suggest = h('div.chat-suggest')
    for (const q of FAQ_SUGGESTIONS) suggest.appendChild(h('button', { type: 'button', on: { click: () => ask(q) } }, q))
    list.appendChild(suggest)
  }
  if (!turns.length) showSuggestions()

  function offlineReply(text) {
    let a = faqAnswer(text)
    if (!a) {
      const g = glossaryLookup(text)
      if (g.length) a = g.map(([t, d]) => `**${t}**: ${d}`).join('\n\n')
    }
    const m = addMsg(
      'assistant',
      a ||
        'Sin conexión con Claude solo puedo responder a preguntas frecuentes. Prueba con temas como: plan de estudio, perder piezas, aperturas, revisar partidas, calcular, clavada, horquilla, oposición, Lucena y Philidor, zugzwang, clasificación de jugadas o precisión.',
    )
    m.appendChild(h('span.offline-note', 'Respuesta automática: el coach con IA no está disponible en esta vista o está desactivado en Ajustes.'))
  }

  async function ask(text) {
    text = (text || '').trim()
    if (!text || busy) return
    if (suggest) {
      suggest.remove()
      suggest = null
    }
    store.mutate((p) => (p.stats.coachQuestions = (p.stats.coachQuestions || 0) + 1))
    const sample = await getSample()
    addMsg('user', text)
    if (!sample) {
      offlineReply(text)
      return
    }
    turns.push({ role: 'user', content: text })
    busy = true
    sendB.hidden = true
    stopB.hidden = false
    const ai = h('div.msg.ai', h('span.spinner', { style: { width: '14px', height: '14px', borderWidth: '2px' } }), ' Pensando…')
    const tool = h('div.tool')
    list.append(ai)
    ai.appendChild(tool)
    currentAi = { ai, tool }
    ai.scrollIntoView({ block: 'nearest' })
    ctl = new AbortController()
    const input = [{ role: 'user', content: instructions(opts.context) }, ...turns.slice(-12)]
    let tools = makeTools(ui)
    try {
      const lim = await sample.limits().catch(() => null)
      if (lim && !lim.tools) tools = undefined
    } catch (e) {}
    try {
      const res = await sample(input, {
        signal: ctl.signal,
        modelTier: ['quick', 'default', 'complex'].includes(store.profile.settings.coachTier) ? store.profile.settings.coachTier : 'default',
        cache: false, // every chat turn must get a fresh answer
        tools,
        onText: ({ text: t }) => {
          clear(ai).appendChild(mdToDom(t))
          ai.appendChild(tool)
          ai.scrollIntoView({ block: 'nearest' })
        },
      })
      clear(ai).appendChild(mdToDom(res.text))
      if (res.truncated) ai.appendChild(h('div.tool', 'Respuesta cortada: pide menos de una vez.'))
      turns.push({ role: 'assistant', content: res.text })
      if (opts.persist) store.mutate((p) => (p.coach.chat = turns.slice(-20)))
    } catch (e) {
      const code = e && e.code
      if (code === 'cancelled') {
        if (e.text) {
          clear(ai).appendChild(mdToDom(e.text))
          turns.push({ role: 'assistant', content: e.text })
        } else ai.remove()
      } else {
        if (code === 'not_granted' || code === 'sampling_disabled') declined = true
        clear(ai).appendChild(mdToDom((e && e.text ? e.text + '\n\n' : '') + (ERR[code] || 'No he podido contestar ahora. Vuelve a intentarlo en un momento.')))
        turns.pop()
        if (declined && faqAnswer(text)) offlineReply(text)
      }
    } finally {
      busy = false
      currentAi = null
      sendB.hidden = false
      stopB.hidden = true
    }
  }

  sendB.addEventListener('click', () => {
    const t = ta.value
    ta.value = ''
    ask(t)
  })
  stopB.addEventListener('click', () => ctl && ctl.abort())
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendB.click()
    }
  })
  if (opts.seed) setTimeout(() => ask(opts.seed), 50)
  return {
    el,
    ask,
    clearHistory() {
      turns.length = 0
      clear(list)
      if (opts.intro) addMsg('assistant', opts.intro)
      showSuggestions()
      if (opts.persist) store.mutate((p) => (p.coach.chat = []))
    },
    destroy() {
      ctl && ctl.abort()
    },
  }
}

/** Context text describing an analysed move for the AI. */
export function moveContext(p, ex, { gamePgn = null, who = 'el alumno' } = {}) {
  const lines = []
  lines.push(`Posición antes de la jugada (FEN): ${p.fenBefore}`)
  lines.push(`Juega ${who} con ${p.color === 'w' ? 'blancas' : 'negras'}. Jugada hecha: ${p.san}.`)
  if (CLASSES[p.cls]) lines.push(`Clasificación de la app (umbrales de puntos esperados): ${CLASSES[p.cls].label}. Probabilidad de ganar antes ${Math.round(p.wBefore)} %, después ${Math.round(p.wAfter)} %.`)
  if (p.best && p.best !== p.uci) {
    const bl = pvToSan(p.fenBefore, p.bestPv || [p.best], 8)
    lines.push(`Mejor jugada según Stockfish: ${bl[0]} (${fmtScore(toWhite(p.bestScore, p.color))} desde las blancas). Línea: ${bl.join(' ')}.`)
  }
  if (p.replyPv && p.replyPv.length) lines.push(`Respuesta principal del rival tras la jugada: ${pvToSan(p.fenAfter, p.replyPv, 6).join(' ')}.`)
  if (ex && ex.text) lines.push(`Explicación automática ya mostrada al alumno: ${ex.title}. ${ex.text}`)
  if (gamePgn) lines.push(`Partida completa (PGN): ${gamePgn.slice(0, 2500)}`)
  return lines.join('\n')
}

/** Open a coach modal about one move. */
export function askCoachAboutMove({ ply, ex, game }) {
  if (!aiEnabled()) {
    toast('El coach con IA está desactivado. Actívalo en Perfil → Ajustes.')
    return
  }
  const bestMove = ply.best && ply.best !== ply.uci ? uciToMove(ply.best) : null
  const played = uciToMove(ply.uci)
  const arrows = [{ from: played.from, to: played.to, color: 'yellow' }]
  if (bestMove) arrows.push({ from: bestMove.from, to: bestMove.to, color: 'best' })
  const question =
    ['blunder', 'mistake', 'miss', 'inaccuracy'].includes(ply.cls)
      ? `¿Por qué ${sanText(ply.san)} es ${CLASSES[ply.cls].label.toLowerCase()} y qué tendría que haber pensado antes de jugarla?`
      : `Explícame la idea de ${sanText(ply.san)} en esta posición.`
  const chat = chatPanel({
    context: moveContext(ply, ex, { gamePgn: game && game.pgn ? (typeof game.pgn === 'function' ? game.pgn() : game.pgn) : null }),
    board: { fen: ply.fenBefore, orientation: ply.color, arrows },
    seed: question,
  })
  const m = modal({ title: `${COACH_NAME} · ${sanText(ply.san)}`, body: chat.el, wide: true, onClose: () => chat.destroy() })
  m.box.classList.add('coach-modal')
}

/** Glossary of terms (searchable). */
export function glossaryModal() {
  const input = h('input.input', { type: 'search', placeholder: 'Busca un término: clavada, oposición, zugzwang…', 'aria-label': 'Buscar en el glosario' })
  const list = h('dl.glossary')
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  function render() {
    const q = norm(input.value.trim())
    clear(list)
    for (const [t, d] of GLOSSARY) {
      if (q && !norm(t + ' ' + d).includes(q)) continue
      list.append(h('dt', t), h('dd', d))
    }
    if (!list.children.length) list.appendChild(h('p.muted', 'No encuentro ese término. Prueba a preguntárselo a tu coach.'))
  }
  input.addEventListener('input', render)
  render()
  const m = modal({ title: 'Glosario', body: h('div.stack', input, list), wide: true, actions: [{ label: 'Cerrar', primary: true }] })
  m.box.classList.add('glossary-modal')
}

/** General chat modal (from anywhere). */
export function openCoachChat(seed = null, context = null) {
  const chat = chatPanel({
    persist: !context,
    context,
    seed,
    intro: aiEnabled()
      ? `Hola, soy ${COACH_NAME}, tu entrenadora. Pregúntame lo que quieras: qué estudiar esta semana, cómo jugar una apertura, por qué pierdes las partidas… Si hace falta, compruebo las jugadas con el motor.`
      : `Hola, soy ${COACH_NAME}, tu entrenadora. Aquí no puedo usar la IA, pero sí responderte a las preguntas más frecuentes sobre cómo estudiar, aperturas, táctica y finales.`,
  })
  const m = modal({ title: `Tu coach`, body: chat.el, wide: true, onClose: () => chat.destroy() })
  m.box.classList.add('coach-modal')
  return chat
}
