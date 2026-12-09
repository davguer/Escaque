// Bots: original characters with an approximate Elo and a move-choice
// model. Below ~1500 the engine is weakened by shallow search, sampling
// among candidate moves and occasional "natural-looking" slips; above it,
// Stockfish's own strength limiter (UCI_Elo) takes over.
import { safeChess, VALUES, START_FEN } from '../core/chess.js'

const CENTER_SQS = ['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5']

export const BOTS = [
  { id: 'pipo', name: 'Pipo', elo: 250, color: '#e0a458', glyph: 'p', style: 'random', bio: 'Acaba de aprender cómo se mueve el caballo. Casi siempre.', hello: '¡Hola! Me han dicho que el caballo salta. ¿Es verdad?' },
  { id: 'lola', name: 'Lola', elo: 400, color: '#f28f8f', glyph: 'p', style: 'checks', bio: 'Le encantan los jaques, aunque no sirvan para nada.', hello: 'Te aviso: voy a dar muchos jaques.' },
  { id: 'kiko', name: 'Kiko', elo: 550, color: '#8fb8f2', glyph: 'q', style: 'queen', bio: 'Saca la dama en la jugada dos y espera que funcione.', hello: 'Mi dama y yo tenemos un plan secreto.' },
  { id: 'marta', name: 'Marta', elo: 700, color: '#b28ff2', glyph: 'n', style: 'attack', bio: 'Juega rápido y confía en la suerte.', hello: 'Rapidito, ¿vale? Que me aburro.' },
  { id: 'dani', name: 'Dani', elo: 850, color: '#7fd1b9', glyph: 'b', style: 'normal', bio: 'Se sabe los principios de apertura… casi todos.', hello: 'Centro, desarrollo y enroque. ¿Lo he dicho bien?' },
  { id: 'irene', name: 'Irene', elo: 1000, color: '#f2c94c', glyph: 'n', style: 'normal', bio: 'Sólida en la apertura, distraída en el final.', hello: 'A ver si hoy llego al final sin despistarme.' },
  { id: 'oscar', name: 'Óscar', elo: 1150, color: '#6fa8dc', glyph: 'r', style: 'trades', bio: 'Le gusta cambiar piezas y simplificar.', hello: 'Cuantas menos piezas, menos líos.' },
  { id: 'sara', name: 'Sara', elo: 1300, color: '#e06666', glyph: 'q', style: 'attack', bio: 'Táctica afilada: no dejes nada colgado.', hello: 'Si dejas una pieza sin defender, me la como.' },
  { id: 'hugo', name: 'Hugo', elo: 1450, color: '#93c47d', glyph: 'b', style: 'normal', bio: 'Jugador de club, paciente y posicional.', hello: 'Sin prisas. Las partidas se ganan poco a poco.' },
  { id: 'noa', name: 'Noa', elo: 1600, color: '#c27ba0', glyph: 'n', style: 'normal', bio: 'Prepara sus aperturas como si fuera a un torneo.', hello: 'Tengo una novedad preparada para hoy.' },
  { id: 'bruno', name: 'Bruno', elo: 1800, color: '#cc4125', glyph: 'q', style: 'attack', bio: 'Ataca al rey sin piedad.', hello: 'Espero que tu rey esté bien protegido.' },
  { id: 'elena', name: 'Elena', elo: 2000, color: '#3d85c6', glyph: 'r', style: 'normal', bio: 'Experta en finales: técnica impecable.', hello: 'Si llegamos al final, ya sabes quién ganará.' },
  { id: 'ferran', name: 'Maestro Ferran', elo: 2200, color: '#674ea7', glyph: 'k', style: 'normal', bio: 'Maestro de club. Enseña mientras juega.', hello: 'Juega con calma y piensa cada jugada. Te observo.' },
  { id: 'ines', name: 'Gran Maestra Inés', elo: 2450, color: '#a61c00', glyph: 'q', style: 'normal', bio: 'Calcula variantes como una profesional.', hello: 'Será una partida interesante. Suerte.' },
  { id: 'titan', name: 'Titán', elo: 2800, color: '#434343', glyph: 'k', style: 'normal', bio: 'Juega casi sin errores.', hello: 'Calculando…' },
  { id: 'maquina', name: 'Máquina', elo: 3190, color: '#111111', glyph: 'k', style: 'normal', bio: 'Stockfish a máxima potencia permitida por el limitador.', hello: '…' },
]

// Lines in each bot's own voice (mixed with the generic REACTIONS below).
const LINES = {
  pipo: { check: ['¡Jaque! Creo. ¿Se hace así?'], capture: ['¡Ñam! Una pieza.'], userBlunder: ['¿Eso se puede hacer?'], botBlunder: ['¿Dónde se ha ido mi caballo?'], win: ['¿¡He ganado!? ¡Voy a contárselo a todo el mundo!'], lose: ['¡Bien jugado! Mañana practico más.'] },
  lola: { check: ['¡Jaque! Y vendrán más.', 'Jaque número… ya he perdido la cuenta.'], win: ['¿Ves? Los jaques funcionan.'], lose: ['Vale, vale: los jaques sin plan no sirven de mucho.'] },
  kiko: { capture: ['¡Mi dama no perdona!'], botBlunder: ['¿Por qué siempre me atacan la dama?'], lose: ['Quizá debería sacar la dama un poco más tarde…'] },
  marta: { check: ['¡Jaque! Venga, rápido.'], userBlunder: ['¡Ja! Lo he visto a la primera.'], lose: ['Me he precipitado otra vez, ¿verdad?'] },
  dani: { userBlunder: ['Eso no sigue los principios, ¿eh?'], lose: ['Tendré que repasar los principios de la apertura.'] },
  irene: { botBlunder: ['Ay, otra vez distraída.'], win: ['¡Esta vez he llegado al final sin despistarme!'] },
  oscar: { capture: ['Cambiamos y tan tranquilos.', 'Una pieza menos de la que preocuparse.'] },
  sara: { userBlunder: ['¿Has visto lo que has dejado sin defender?', 'Te lo dije: me como todo lo que cuelga.'], capture: ['Gracias, me la quedo.'] },
  hugo: { check: ['Jaque. Sin prisa.'], win: ['Poco a poco, como siempre.'], lose: ['Bien jugado. Has tenido más paciencia que yo.'] },
  noa: { botBlunder: ['Esto no estaba en mi preparación…'], win: ['La preparación siempre da frutos.'] },
  bruno: { check: ['¡Tu rey tiembla!', 'Jaque. El ataque no ha hecho más que empezar.'], win: ['El ataque al rey nunca falla… casi nunca.'] },
  elena: { capture: ['En el final, cada peón cuenta.'], win: ['Los finales se ganan con técnica.'], lose: ['Me has ganado en mi terreno. Bravo.'] },
  ferran: { userBlunder: ['Antes de mover: jaques, capturas y amenazas. ¿Lo habías revisado?', 'Esta jugada la miraremos en la revisión.'], win: ['Revisa la partida: ahí está la lección de hoy.'], lose: ['¡Muy bien! Así se juega: pensando cada jugada.'] },
  ines: { userBlunder: ['Ese error tiene castigo.'], lose: ['Impresionante. Me has superado.'] },
  titan: { check: ['Jaque.'], win: ['Previsible.'], lose: ['Error de cálculo detectado. Enhorabuena.'] },
  maquina: { check: ['Jaque.'], capture: ['…'], userBlunder: ['Evaluación actualizada.'], win: ['Resultado esperado.'], lose: ['Imposible. Revisando mis cálculos…'] },
}

/** A reaction line for this bot: its own voice most of the time, generic otherwise. */
export function botLine(bot, kind) {
  const own = (bot && LINES[bot.id] && LINES[bot.id][kind]) || []
  const generic = REACTIONS[kind] || ['…']
  const pool = own.length && Math.random() < 0.7 ? own : [...own, ...generic]
  return pool[Math.floor(Math.random() * pool.length)]
}

// Favourite openings (SAN, from the initial position). While the game follows one of
// these lines the bot keeps playing it (90 % of the time), which gives each bot its own
// character and lets the student practise against specific openings.
const OPENINGS = {
  lola: { fav: 'Mate del Pastor (¡aprende a defenderte!)', lines: ['e4 e5 Bc4 Nc6 Qh5', 'e4 e5 Qh5 Nc6 Bc4'] },
  kiko: { fav: 'La dama al ataque desde el principio', lines: ['e4 e5 Qh5', 'e4 e5 Qf3', 'e4 e5 Nf3 Qf6', 'd4 e6 c4 Qh4'] },
  marta: { fav: 'Gambito de Rey · Dos Caballos · Gambito de Dama Aceptado', lines: ['e4 e5 f4', 'e4 e5 Nf3 Nc6 Bc4 Nf6', 'd4 d5 c4 dxc4'] },
  dani: { fav: 'Italiana · Gambito de Dama', lines: ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 'd4 d5 c4 e6 Nc3 Nf6'] },
  irene: { fav: 'Sistema Londres · Caro-Kann', lines: ['d4 d5 Bf4 Nf6 e3 e6 Nf3', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3', 'e4 c6 d4 d5', 'd4 d5 c4 c6'] },
  oscar: { fav: 'Variantes del cambio · Escandinava', lines: ['e4 e6 d4 d5 exd5 exd5', 'e4 c6 d4 d5 exd5 cxd5', 'e4 d5 exd5 Qxd5 Nc3 Qa5', 'd4 d5 c4 dxc4'] },
  sara: { fav: 'Escocesa · Siciliana', lines: ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4', 'd4 Nf6 c4 g6'] },
  hugo: { fav: 'Gambito de Dama · Francesa', lines: ['d4 d5 c4 e6 Nc3 Nf6 Bg5', 'd4 Nf6 c4 e6 Nf3 d5 Nc3', 'e4 e6 d4 d5', 'd4 d5 c4 e6'] },
  noa: { fav: 'Española · Siciliana Najdorf · Nimzoindia', lines: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'd4 Nf6 c4 e6 Nc3 Bb4'] },
  bruno: { fav: 'Gambito Evans · Gambito de Rey · Siciliana Dragón · Holandesa', lines: ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'e4 e5 f4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'd4 f5'] },
  elena: { fav: 'Inglesa · Caro-Kann · Eslava', lines: ['c4 e5 Nc3 Nf6 g3', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'd4 d5 c4 c6'] },
  ferran: { fav: 'Española · Gambito de Dama Rehusado', lines: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', 'e4 e5 Nf3 Nc6 Bb5 a6', 'd4 d5 c4 e6 Nc3 Nf6'] },
  ines: { fav: 'Siciliana Najdorf · Berlinesa · Nimzoindia', lines: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3', 'd4 Nf6 c4 e6 Nf3 d5', 'e4 e5 Nf3 Nc6 Bb5 Nf6', 'd4 Nf6 c4 e6 Nc3 Bb4'] },
}

/** Favourite openings of a bot (text), or null. */
export function botFavourites(bot) {
  return (bot && OPENINGS[bot.id] && OPENINGS[bot.id].fav) || null
}

const strip = (san) => san.replace(/[+#?!]/g, '')

/** Next move from the bot's favourite lines, if the game still follows one. */
function favouriteMove(bot, history, legal, rng) {
  const o = OPENINGS[bot.id]
  if (!o || !history || history[0] === '_' || history.length >= 24) return null
  const c = safeChess(START_FEN)
  const sans = []
  for (const u of history) {
    let m = null
    try {
      m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    } catch (e) {
      m = null
    }
    if (!m) return null
    sans.push(strip(m.san))
  }
  const ply = sans.length
  const cands = []
  for (const line of o.lines) {
    const L = line.split(' ')
    if (L.length > ply && sans.every((x, i) => strip(L[i]) === x)) cands.push(strip(L[ply]))
  }
  if (!cands.length || rng() > 0.9) return null
  const want = cands[Math.floor(rng() * cands.length)]
  const m = legal.find((x) => strip(x.san) === want)
  return m ? m.from + m.to + (m.promotion || '') : null
}

export function botById(id) {
  return BOTS.find((b) => b.id === id)
}

export function customBot(elo) {
  return { id: 'custom', name: `Bot ${elo}`, elo, color: '#8e7cc3', glyph: 'k', style: 'normal', bio: 'Bot con el Elo que tú elijas.', hello: '¿Preparado?', custom: true }
}

// Piecewise-linear interpolation over a table [[elo, value], ...]
function interp(table, x) {
  if (x <= table[0][0]) return table[0][1]
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1]
      const [x1, y1] = table[i]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  }
  return table[table.length - 1][1]
}

export const SF_THRESHOLD = 1500

/** Strength parameters for an Elo. */
export function botParams(elo) {
  if (elo >= SF_THRESHOLD) {
    return {
      mode: 'sf',
      sfElo: Math.round(interp(SF_MAP, elo)),
      movetime: Math.round(interp([[1500, 250], [2000, 450], [2500, 800], [3000, 1300], [3190, 1800]], elo)),
      bookPlies: Math.round(interp([[1500, 12], [2000, 18], [2600, 24]], elo)),
    }
  }
  return {
    mode: 'custom',
    depth: Math.round(interp(DEPTH_T, elo)),
    multipv: 12,
    temp: interp(TEMP_T, elo),
    pBlunder: interp(BLUNDER_T, elo),
    bookPlies: Math.round(interp([[250, 0], [500, 2], [700, 4], [1000, 6], [1450, 10]], elo)),
  }
}

// Tables are calibrated with bot-vs-bot matches (scripts/calibrate-bots.mjs)
export let DEPTH_T = [[250, 2], [400, 2], [550, 3], [700, 4], [850, 4], [1000, 5], [1150, 6], [1300, 6], [1450, 7]]
export let TEMP_T = [[250, 255], [400, 187], [550, 150], [700, 120], [850, 92], [1000, 69], [1150, 57], [1300, 46], [1450, 37]]
export let BLUNDER_T = [[250, 0.205], [400, 0.151], [550, 0.12], [700, 0.094], [850, 0.068], [1000, 0.047], [1150, 0.038], [1300, 0.029], [1450, 0.023]]
export let SF_MAP = [[1500, 1770], [2000, 2150], [2500, 2550], [3190, 3190]]

export function setTables(t) {
  if (t.DEPTH_T) DEPTH_T = t.DEPTH_T
  if (t.TEMP_T) TEMP_T = t.TEMP_T
  if (t.BLUNDER_T) BLUNDER_T = t.BLUNDER_T
  if (t.SF_MAP) SF_MAP = t.SF_MAP
}

/** Score (mover POV) to a comparable number; mates are huge but ordered. */
function scoreNum(s) {
  if (!s) return 0
  if (s.mate != null) return s.mate > 0 ? 20000 - s.mate * 100 : -20000 - s.mate * 100
  return s.cp
}

/** Weight of a "natural" move for a beginner-style slip. */
function naturalWeight(m, style, ply) {
  let w = 1
  if (m.captured) w += 2 + VALUES[m.captured]
  if (m.san.includes('+')) w += style === 'checks' ? 6 : 2
  if (CENTER_SQS.includes(m.to)) w += 1
  if ((m.piece === 'n' || m.piece === 'b') && (m.from[1] === '1' || m.from[1] === '8')) w += 1.2
  if (m.piece === 'q') w += style === 'queen' && ply < 16 ? 5 : 0.4
  if (m.piece === 'k' && !m.flags.includes('k') && !m.flags.includes('q')) w *= 0.25
  if (m.flags.includes('k') || m.flags.includes('q')) w += 1.5
  return w
}

function weightedPick(items, weights, rng) {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Choose the bot's move.
 * args: {engine, fen, history:[uci], bot, book (openings trie fn), rng, clock:{mine, inc}}
 * returns {uci, source: 'book'|'engine'|'slip', lines}
 */
export async function chooseBotMove({ engine, fen, history = [], bot, bookNext, rng = Math.random, clock }) {
  const params = botParams(bot.elo)
  const c = safeChess(fen)
  const legal = c.moves({ verbose: true })
  if (!legal.length) return null
  if (legal.length === 1) return { uci: legal[0].from + legal[0].to + (legal[0].promotion || ''), source: 'forced' }
  const ply = history.length

  // the bot's favourite openings
  const fav = favouriteMove(bot, history, legal, rng)
  if (fav) return { uci: fav, source: 'book' }

  // opening book
  if (bookNext && ply < params.bookPlies) {
    const cands = bookNext(history)
    if (cands && cands.length && rng() < 0.92) {
      const pickd = weightedPick(cands, cands.map((x) => x.n), rng)
      if (legal.some((m) => m.from + m.to + (m.promotion || '') === pickd.uci)) return { uci: pickd.uci, source: 'book' }
    }
  }

  if (params.mode === 'sf') {
    let movetime = params.movetime
    if (clock && clock.mine != null) movetime = Math.max(60, Math.min(movetime, clock.mine / 35 + (clock.inc || 0) * 0.6))
    const res = await engine.search({ fen, elo: params.sfElo, movetime, multipv: 1 })
    return { uci: res.bestmove || legal[0].from + legal[0].to, source: 'engine', lines: res.lines }
  }

  // custom weakened play
  const res = await engine.search({ fen, depth: params.depth, multipv: Math.min(params.multipv, legal.length) })
  const lines = (res.lines || []).filter((l) => l.pv && l.pv.length)
  if (!lines.length) return { uci: res.bestmove, source: 'engine' }
  const bestS = scoreNum(lines[0].score)
  // A slip: a natural-looking move chosen without real calculation.
  // Mates in one are rarely missed above 400.
  const mateNow = lines[0].score && lines[0].score.mate === 1
  const pSlip = mateNow ? params.pBlunder * (bot.elo < 400 ? 0.8 : 0.25) : params.pBlunder
  if (rng() < pSlip) {
    const ws = legal.map((m) => naturalWeight(m, bot.style, ply))
    const m = weightedPick(legal, ws, rng)
    const u = m.from + m.to + (m.promotion || '')
    const ln = lines.find((l) => l.pv[0] === u)
    // how much the slip costs (centipawns, unknown moves are assumed bad)
    const loss = ln ? Math.max(0, bestS - scoreNum(ln.score)) : 300
    return { uci: u, source: 'slip', lines, loss }
  }
  const T = Math.max(1, params.temp)
  const ws = lines.map((l) => {
    let w = Math.exp((scoreNum(l.score) - bestS) / T)
    // style nudges
    const mv = legal.find((m) => m.from + m.to + (m.promotion || '') === l.pv[0])
    if (mv) {
      if (bot.style === 'checks' && mv.san.includes('+')) w *= 2.2
      if (bot.style === 'attack' && (mv.captured || mv.san.includes('+'))) w *= 1.35
      if (bot.style === 'trades' && mv.captured && VALUES[mv.captured] >= VALUES[mv.piece]) w *= 1.5
      if (bot.style === 'queen' && mv.piece === 'q' && ply < 20) w *= 2.5
    }
    return w
  })
  const chosen = weightedPick(lines, ws, rng)
  return { uci: chosen.pv[0], source: 'engine', lines }
}

/** Short reactions so bots feel alive. */
export const REACTIONS = {
  userBlunder: ['¿Seguro? Creo que acabas de regalarme algo.', '¡Gracias por el regalo!', 'Uy… eso no lo has pensado mucho.', 'Mmm, interesante decisión.'],
  botBlunder: ['Vaya, creo que me he equivocado.', 'Ups. Eso no estaba en mis planes.', 'No mires, no mires…'],
  check: ['¡Jaque!', 'Cuidado con tu rey.', 'Jaque, a ver cómo sales.'],
  capture: ['Me lo llevo.', 'Esto es mío.', 'Material es material.'],
  win: ['¡Buena partida! Esta vez he ganado yo.', 'Te ha faltado poco. ¿La revancha?'],
  lose: ['¡Enhorabuena! Me has ganado bien.', 'Muy bien jugado. Tendré que estudiar más.'],
  draw: ['Tablas. Partida muy disputada.', 'Ni para ti ni para mí.'],
}
