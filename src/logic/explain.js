// Rule-based coach: turns engine data + static tactical detectors into
// short, teacher-like Spanish explanations for each move.
import { safeChess, playUci, uciToMove, NAMES, NAMES_ART, VALUES, opposite, findKing, pvToSan, nullMoveFen } from '../core/chess.js'
import { hangingPieces, forkAt, linesOf, discoveredAttacks, undevelopedMinors, hasCastled, CENTER, see, checkers } from './tactics.js'
import { winPct, fmtScore, CLASSES } from './classify.js'
import { toWhite, negate } from '../core/uci.js'

const art = (t) => NAMES_ART[t] || t
const name = (t) => NAMES[t] || t
const DEL = { p: 'del', n: 'del', b: 'del', r: 'de la', q: 'de la', k: 'del' }
const pick = (arr, seed) => arr[Math.abs(seed | 0) % arr.length]
const fem = (t) => t === 'q' || t === 'r'
const agree = (t, m, f) => (fem(t) ? f : m)

function pieceWithSq(t, sq) {
  return `${art(t)} de ${sq}`
}

function lowerFirst(s) {
  return s && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s
}

function savedWords(s) {
  return s.moved ? `pones a salvo tu ${name(s.type)}` : `defiendes tu ${name(s.type)} de ${s.sq}`
}

/** Static features of a move, computed from the position before it. */
export function moveFeatures(fenBefore, uci) {
  const c = safeChess(fenBefore)
  if (!c) return null
  const mover = c.turn()
  const m = playUci(c, uci)
  if (!m) return null
  const after = c
  const f = {
    san: m.san,
    piece: m.piece,
    from: m.from,
    to: m.to,
    color: mover,
    capture: m.captured || null,
    check: after.inCheck(),
    mate: after.isCheckmate(),
    castle: m.flags.includes('k') ? 'corto' : m.flags.includes('q') ? 'largo' : null,
    promotion: m.promotion || null,
    develops: false,
    center: CENTER.includes(m.to),
    fork: null,
    pin: null,
    skewer: null,
    discovered: [],
    doubleCheck: false,
    hangs: [],
    fenAfter: after.fen(),
  }
  const homeMinor = mover === 'w' ? ['b1', 'g1', 'c1', 'f1'] : ['b8', 'g8', 'c8', 'f8']
  if ((m.piece === 'n' || m.piece === 'b') && homeMinor.includes(m.from)) f.develops = true
  try {
    f.fork = forkAt(after, m.to)
    const lines = linesOf(after, mover)
    f.pin = lines.pins.find((p) => p.by === m.to) || null
    f.skewer = lines.skewers.find((p) => p.by === m.to) || null
    f.discovered = discoveredAttacks(fenBefore, f.fenAfter, m.from, m.to)
    f.doubleCheck = checkers(after).length >= 2
    // pieces of the mover left en prise that were not before
    const nm = nullMoveFen(fenBefore)
    const before = nm ? safeChess(nm) : null
    const was = new Set((before ? hangingPieces(before, mover) : []).map((h) => h.sq))
    // a piece that just captured something worth as much is an exchange, not a piece left en prise
    f.hangs = hangingPieces(after, mover).filter((h) => !was.has(h.sq) && !(h.sq === m.to && m.captured && VALUES[m.captured] >= VALUES[h.type]))
    // enemy pieces newly en prise (what the move threatens)
    const oppC = opposite(mover)
    const thrBefore = new Set()
    {
      const cb = safeChess(fenBefore)
      if (cb) for (const h of hangingPieces(cb, oppC)) thrBefore.add(h.sq)
    }
    const afterMoverTurn = nullMoveFen(f.fenAfter)
    const am = afterMoverTurn ? safeChess(afterMoverTurn) : null
    const newThreats = am ? hangingPieces(am, oppC).filter((h) => !thrBefore.has(h.sq)) : []
    f.threats = newThreats.filter((h) => h.type !== 'p')
    f.pawnThreats = newThreats.filter((h) => h.type === 'p')
    // did the move rescue a piece that was hanging?
    const still = new Set(hangingPieces(after, mover).map((h) => h.sq))
    f.saved = [...was].filter((s) => !still.has(s) && s !== m.from)
    if (was.has(m.from) && !still.has(m.to)) f.saved.push(m.from)
    // what was rescued, for the wording: a defended piece keeps its square, a fleeing one moved
    const cb2 = safeChess(fenBefore)
    f.savedPieces = f.saved.map((s) => ({ sq: s, type: cb2 && cb2.get(s) ? cb2.get(s).type : 'p', moved: s === m.from }))
  } catch (e) {
    /* detectors are best effort */
  }
  return f
}

/** Material swing (mover POV) along a line from a position. */
function materialSwing(fen, pv, plies = 6) {
  const c = safeChess(fen)
  if (!c) return 0
  const mover = c.turn()
  let swing = 0
  for (const u of pv.slice(0, plies)) {
    const t = c.turn()
    const m = playUci(c, u)
    if (!m) break
    if (m.captured) swing += (t === mover ? 1 : -1) * VALUES[m.captured]
    if (m.promotion) swing += (t === mover ? 1 : -1) * (VALUES[m.promotion] - 1)
  }
  return swing
}

function evalWords(w) {
  if (w >= 97) return 'ganada'
  if (w >= 80) return 'claramente mejor'
  if (w >= 62) return 'algo mejor'
  if (w > 38) return 'igualada'
  if (w > 20) return 'algo peor'
  if (w > 3) return 'claramente peor'
  return 'perdida'
}

function mateIn(score) {
  if (!score || score.mate == null) return null
  return score.mate
}

/** Reason why a (good) move is good, from its features. */
function goodReason(f, seed) {
  if (!f) return ''
  if (f.mate) return '¡Es jaque mate!'
  if (f.doubleCheck) return 'Es un jaque doble: el rey rival solo puede moverse.'
  if (f.fork) {
    const ts = f.fork.targets.map((t) => art(t.type)).join(' y ')
    return `Con ${art(f.piece)} haces una horquilla: atacas a la vez ${ts}.`
  }
  if (f.pin) return `Clavas ${art(f.pin.pinnedType)} de ${f.pin.pinned}: si se mueve, quedaría ${agree(f.pin.behindType, 'expuesto', 'expuesta')} ${art(f.pin.behindType)}.`
  if (f.skewer) return `Es una enfilada: atacas ${art(f.skewer.frontType)} y, cuando se aparte, cae ${art(f.skewer.backType)}.`
  if (f.discovered && f.discovered.length) {
    const d = f.discovered[0]
    return d.check ? 'Destapas un jaque con otra pieza: un ataque a la descubierta.' : `Al moverte, ${art(d.piece)} de ${d.by} ataca ${art(d.targetType)} de ${d.target}: ataque a la descubierta.`
  }
  if (f.capture && f.capture !== 'p') return `Capturas ${art(f.capture)}${VALUES[f.capture] >= VALUES[f.piece] ? ' sin perder material' : ''}.`
  if (f.promotion) return `Coronas el peón y lo conviertes en ${art(f.promotion)}.`
  if (f.castle) return pick([`Enroque ${f.castle}: pones el rey a salvo y conectas las torres.`, `Enrocas (${f.castle}): rey seguro y torres conectadas, justo lo que pide la apertura.`], seed)
  if (f.threats && f.threats.length) {
    const t = f.threats[0]
    const all = [...f.threats, ...(f.pawnThreats || [])]
    if (all.length >= 2) return `Atacas a la vez ${all.slice(0, 2).map((x) => pieceWithSq(x.type, x.sq)).join(' y ')}${f.savedPieces && f.savedPieces.length ? ` y, de paso, ${savedWords(f.savedPieces[0])}` : ''}.`
    return `Atacas ${pieceWithSq(t.type, t.sq)}${f.savedPieces && f.savedPieces.length ? ` y, de paso, ${savedWords(f.savedPieces[0])}` : ''}.`
  }
  if (f.savedPieces && f.savedPieces.length) {
    const s = savedWords(f.savedPieces[0])
    return s[0].toUpperCase() + s.slice(1) + `, que estaba ${agree(f.savedPieces[0].type, 'amenazado', 'amenazada')}.`
  }
  if (f.develops) return pick([`Desarrollas ${art(f.piece)} hacia una buena casilla.`, `Sacas ${art(f.piece)} y ganas actividad: desarrollo antes que ataques prematuros.`], seed)
  if (f.piece === 'p' && f.center) return 'Ocupas el centro con un peón y ganas espacio.'
  if (f.pawnThreats && f.pawnThreats.length) return f.pawnThreats.length > 1 ? `Atacas a la vez los peones de ${f.pawnThreats.map((t) => t.sq).join(' y ')}.` : `Amenazas ganar el peón de ${f.pawnThreats[0].sq}.`
  if (f.check) return 'Das jaque y obligas al rival a responder.'
  if (f.capture === 'p') return 'Ganas un peón.'
  if (f.piece === 'k') return 'Mejoras la posición de tu rey.'
  return ''
}

/**
 * Explain one analysed move.
 * p: analysed ply; opts: {fmt (san formatter), who: 'Tú'|'Tu rival'|..., opening}
 * returns {title, text, tags, arrows, bestSan, linesan}
 */
export function explainPly(p, opts = {}) {
  const fmt = opts.fmt || ((s) => s)
  const seed = p.ply * 7 + 3
  const f = moveFeatures(p.fenBefore, p.uci)
  const bestF = p.best && p.best !== p.uci ? moveFeatures(p.fenBefore, p.best) : null
  const bestSanLine = p.bestPv && p.bestPv.length ? pvToSan(p.fenBefore, p.bestPv, 6) : []
  const bestSan = bestSanLine[0] || null
  const replySan = p.replyPv && p.replyPv.length ? pvToSan(p.fenAfter, p.replyPv, 6) : []
  const tags = []
  const arrows = []
  const cls = p.cls
  const label = CLASSES[cls] ? CLASSES[cls].label : cls
  const san = fmt(p.san)
  const out = { cls, title: `${san} es ${label.toLowerCase()}`, text: '', tags, arrows, bestSan, bestLine: bestSanLine, replyLine: replySan }
  const mWhite = (x) => (p.color === 'w' ? x : negate(x))
  const scoreAfterMover = p.scoreAfterWhite ? (p.color === 'w' ? p.scoreAfterWhite : negate(p.scoreAfterWhite)) : null
  const mateAgainst = scoreAfterMover && scoreAfterMover.mate != null && scoreAfterMover.mate < 0 ? Math.ceil(Math.abs(scoreAfterMover.mate)) : null
  const mateFor = p.bestScore && p.bestScore.mate != null && p.bestScore.mate > 0 ? p.bestScore.mate : null
  if (p.best && p.best !== p.uci) arrows.push({ uci: p.best, color: 'best' })

  switch (cls) {
    case 'book': {
      out.title = `${san} es teoría de apertura`
      out.text = opts.opening
        ? `Jugada conocida de la ${opts.opening}. Seguir la teoría no es memorizar: estas jugadas cumplen los principios de centro, desarrollo y seguridad del rey.`
        : 'Jugada de libro: es una de las respuestas conocidas en esta apertura.'
      return out
    }
    case 'forced':
      out.title = `${san} era la única jugada`
      out.text = 'No había otra jugada legal.'
      return out
    case 'brilliant': {
      const sac = p.sacrifice
      const what = sac ? art(sac.type) : 'material'
      out.title = `¡${san} es brillante!`
      const cont = replySan.length ? ` Si el rival acepta (${fmt(replySan[0])}), la continuación ${replySan.slice(1, 4).map(fmt).join(' ')} te da ventaja.` : ''
      out.text = `Sacrificas ${what} y es la mejor jugada: la compensación vale más que el material.${cont} Encontrar sacrificios así exige calcular, no solo reconocer patrones.`
      tags.push('sacrificio')
      return out
    }
    case 'great': {
      out.title = `¡${san} es una gran jugada!`
      const w = p.wAfter
      const sec = p.second && p.second.score ? ` La segunda mejor opción dejaba la evaluación en ${fmtScore(p.second.score)} desde tu punto de vista.` : ''
      out.text = [`Era la única jugada que mantenía la partida ${evalWords(w)}.${sec}`, goodReason(f, seed)].filter(Boolean).join(' ')
      return out
    }
    case 'best':
    case 'excellent':
    case 'good': {
      const praise = {
        best: ['Es la mejor jugada.', 'La jugada que elegiría el motor.', 'Exacto: la mejor opción.'],
        excellent: ['Una jugada excelente, casi tan buena como la mejor.', 'Muy buena elección.'],
        good: ['Una jugada correcta.', 'Jugada sólida, aunque había algo un poco mejor.'],
      }[cls]
      out.title = cls === 'best' ? `${san} es la mejor jugada` : `${san} es ${label.toLowerCase()}`
      const parts = [pick(praise, seed), goodReason(f, seed)]
      if (cls === 'good' && bestSan) parts.push(`También era muy bueno ${fmt(bestSan)}.`)
      out.text = parts.filter(Boolean).join(' ')
      return out
    }
    default:
      break
  }

  // ---- bad moves: inaccuracy, mistake, miss, blunder ----
  const reasons = []
  // opponent POV, minus what the move itself captured or promoted (a recapture is not a loss)
  const gained = f ? (f.capture ? VALUES[f.capture] : 0) + (f.promotion ? VALUES[f.promotion] - 1 : 0) : 0
  const swingAfter = materialSwing(p.fenAfter, p.replyPv, 8) - gained
  const swingBest = p.bestPv && p.bestPv.length ? materialSwing(p.fenBefore, p.bestPv, 8) : 0
  const opp = opposite(p.color)
  let main = ''

  if (mateAgainst) {
    main = `Permites mate en ${mateAgainst}${replySan.length ? ': ' + replySan.slice(0, mateAgainst * 2 - 1).map(fmt).join(' ') : ''}.`
    tags.push('mate_permitido')
  } else if (mateFor && cls !== 'inaccuracy') {
    main = `Había mate en ${mateFor} empezando con ${fmt(bestSan)}${bestSanLine.length > 1 ? ' (' + bestSanLine.slice(0, mateFor * 2 - 1).map(fmt).join(' ') + ')' : ''}.`
    tags.push('mate_perdido')
  } else if (swingAfter >= 2 && replySan.length) {
    const r0 = p.replyPv[0]
    const rm = r0 ? uciToMove(r0) : null
    const cAfter = safeChess(p.fenAfter)
    const victim = rm && cAfter ? cAfter.get(rm.to) : null
    const hung = f && f.hangs ? f.hangs.find((h) => rm && h.sq === rm.to) : null
    const rf = moveFeatures(p.fenAfter, r0)
    if (hung) {
      main = `Dejas ${pieceWithSq(hung.type, hung.sq)} sin suficiente defensa y el rival ${agree(hung.type, 'lo', 'la')} captura con ${fmt(replySan[0])}.`
      tags.push('pieza_colgada')
    } else if (rf && rf.fork) {
      main = `Permites una horquilla: tras ${fmt(replySan[0])}, ${art(rf.fork.piece)} rival ataca a la vez ${rf.fork.targets.map((t) => art(t.type)).join(' y ')}.`
      tags.push('horquilla_permitida')
    } else if (rf && rf.pin) {
      main = `Permites una clavada con ${fmt(replySan[0])}: ${art(rf.pin.pinnedType)} de ${rf.pin.pinned} queda ${agree(rf.pin.pinnedType, 'clavado', 'clavada')}.`
      tags.push('clavada_permitida')
    } else if (rf && rf.skewer) {
      main = `Permites una enfilada con ${fmt(replySan[0])}.`
      tags.push('enfilada_permitida')
    } else if (rf && rf.discovered && rf.discovered.length) {
      main = `Permites un ataque a la descubierta: ${fmt(replySan[0])}.`
      tags.push('descubierta_permitida')
    } else if (victim && victim.color === p.color && victim.type !== 'p') {
      main = `El rival captura ${pieceWithSq(victim.type, rm.to)} con ${fmt(replySan[0])} y gana material.`
      tags.push('pieza_colgada')
    } else if (rf && rf.threats && rf.threats.length >= 2) {
      main = `Tras ${fmt(replySan[0])}, el rival ataca dos piezas a la vez (${rf.threats.map((t) => art(t.type)).join(' y ')}) y no puedes salvar ambas.`
      tags.push('ataque_doble_permitido')
    } else {
      main = `El rival gana material con ${replySan.slice(0, 3).map(fmt).join(' ')}.`
      tags.push('material_perdido')
    }
  } else if (swingBest >= 2 && bestF) {
    // you missed a tactic
    if (bestF.fork) {
      main = `Te perdiste una horquilla: con ${fmt(bestSan)}, ${art(bestF.piece)} atacaba a la vez ${bestF.fork.targets.map((t) => art(t.type)).join(' y ')}.`
      tags.push('tactica_perdida', 'horquilla')
    } else if (bestF.pin) {
      main = `Había una clavada: ${fmt(bestSan)} clavaba ${art(bestF.pin.pinnedType)} de ${bestF.pin.pinned}.`
      tags.push('tactica_perdida', 'clavada')
    } else if (bestF.skewer) {
      main = `Había una enfilada con ${fmt(bestSan)}.`
      tags.push('tactica_perdida', 'enfilada')
    } else if (bestF.discovered && bestF.discovered.length) {
      main = `Había un ataque a la descubierta con ${fmt(bestSan)}.`
      tags.push('tactica_perdida', 'descubierta')
    } else if (bestF.capture) {
      const c = safeChess(p.fenBefore)
      const s = c ? see(c, bestF.to, p.color) : 0
      main = s > 0 ? `Podías ganar ${art(bestF.capture)} de ${bestF.to} con ${fmt(bestSan)}: estaba mal ${agree(bestF.capture, 'defendido', 'defendida')}.` : `Con ${fmt(bestSan)} ganabas material: ${bestSanLine.slice(0, 4).map(fmt).join(' ')}.`
      tags.push('pieza_no_capturada')
    } else {
      main = `Con ${fmt(bestSan)} ganabas material: ${bestSanLine.slice(0, 4).map(fmt).join(' ')}.`
      tags.push('tactica_perdida')
    }
  }

  // the reply creates a double attack even if the engine line does not cash it in yet
  if (!main && p.replyPv && p.replyPv[0] && replySan.length) {
    const rf = moveFeatures(p.fenAfter, p.replyPv[0])
    const thr = rf ? [...(rf.threats || []), ...(rf.pawnThreats || [])] : []
    if (rf && rf.fork) {
      main = `Permites ${fmt(replySan[0])}, una horquilla: ${art(rf.fork.piece)} rival ataca a la vez ${rf.fork.targets.map((t) => art(t.type)).join(' y ')}.`
      tags.push('horquilla_permitida')
    } else if (thr.length >= 2) {
      main = `Permites ${fmt(replySan[0])}, que ataca a la vez ${thr.slice(0, 2).map((t) => pieceWithSq(t.type, t.sq)).join(' y ')}.`
      tags.push('ataque_doble_permitido')
    }
  }

  // Opening principles (no tactical reason found)
  if (!main && p.phase === 'opening' && f) {
    const c = safeChess(p.fenBefore)
    const und = c ? undevelopedMinors(c, p.color) : []
    if (f.piece === 'q' && und.length >= 2) {
      main = 'Sacas la dama demasiado pronto: el rival puede ganar tiempos atacándola mientras desarrolla sus piezas.'
      tags.push('apertura_dama_pronto')
    } else if (f.piece === 'k' && !f.castle) {
      main = 'Mover el rey en la apertura le quita el derecho a enrocar y lo deja en el centro.'
      tags.push('apertura_rey')
    } else if ((f.piece === 'n' || f.piece === 'b') && !f.develops && und.length >= 2 && !f.capture) {
      main = 'Mueves otra vez una pieza que ya estaba desarrollada mientras otras siguen en casa. En la apertura, cada pieza una vez y al centro.'
      tags.push('apertura_desarrollo')
    } else if (f.piece === 'p' && ['f', 'g', 'h', 'a', 'b'].includes(f.from[0]) && und.length >= 2) {
      main = 'Esta jugada de peón no ayuda al desarrollo ni al centro, y puede debilitar tu posición.'
      tags.push('apertura_peones')
    } else if (f.piece === 'n' && ['a', 'h'].includes(f.to[0])) {
      main = 'Un caballo en el borde controla menos casillas: «caballo en el borde, mal se defiende».'
      tags.push('apertura_desarrollo')
    }
    if (c && !hasCastled(c, p.color) && bestF && bestF.castle) {
      main = (main ? main + ' ' : '') + 'Era un buen momento para enrocar.'
      tags.push('enroque_tardio')
    }
  }
  if (!main && f && f.piece === 'b' && f.capture === 'n') {
    const c = safeChess(p.fenBefore)
    const bishops = (col) => (c ? c.board().flat().filter((x) => x && x.type === 'b' && x.color === col).length : 0)
    if (bishops(p.color) === 2 && bishops(opp) === 2) {
      main = 'Cambias tu alfil por un caballo sin necesidad y le cedes al rival la pareja de alfiles, una ventaja duradera cuando la posición se abre.'
      tags.push('pareja_alfiles')
    }
  }
  if (!main && p.phase === 'endgame' && bestF && bestF.piece === 'k' && f && f.piece !== 'k') {
    main = `En el final, el rey es una pieza de ataque: ${fmt(bestSan)} lo activaba.`
    tags.push('final_rey_pasivo')
  }
  if (!main && bestF) {
    const r = goodReason(bestF, seed)
    main = `Era mejor ${fmt(bestSan)}${r ? ': ' + lowerFirst(r) : '.'}`
    tags.push('posicional')
  }

  const head = {
    inaccuracy: `${san} es una imprecisión`,
    mistake: `${san} es un error`,
    miss: `${san} es una ocasión perdida`,
    blunder: `${san} es un error grave`,
  }[cls]
  out.title = head || out.title
  const before = evalWords(p.wBefore)
  const afterW = evalWords(p.wAfter)
  const evalTxt = before !== afterW ? ` Tu posición pasa de ${before} a ${afterW}.` : ''
  if (cls === 'miss') {
    out.text = `Tu rival acababa de equivocarse y podías aprovecharlo. ${main}${evalTxt}`
  } else {
    out.text = `${main}${evalTxt}`
  }
  if (bestSan && !out.text.includes(fmt(bestSan))) out.text += ` La mejor era ${fmt(bestSan)}.`
  if (cls === 'blunder' || cls === 'mistake') {
    out.tip = pick(
      [
        'Antes de mover, revisa los jaques, capturas y amenazas de tu rival.',
        'Pregúntate siempre: «¿qué quiere hacer mi rival con su última jugada?».',
        'Cuenta atacantes y defensores de cada pieza antes de dejarla en una casilla.',
      ],
      seed,
    )
  }
  return out
}

/** One-paragraph summary of a game for the player. */
export function summarizeGame(analysis, userColor, meta = {}) {
  const me = userColor
  const plies = analysis.plies.filter((p) => p.color === me)
  const acc = analysis.accuracy && analysis.accuracy[me]
  const cnt = analysis.counts[me]
  const bad = cnt.blunder + cnt.mistake + cnt.miss
  const parts = []
  if (acc != null) parts.push(`Tu precisión ha sido del ${Math.round(acc)} %.`)
  if (cnt.brilliant) parts.push(`¡Encontraste ${cnt.brilliant === 1 ? 'una jugada brillante' : cnt.brilliant + ' jugadas brillantes'}!`)
  if (cnt.great) parts.push(`Hiciste ${cnt.great === 1 ? 'una gran jugada' : cnt.great + ' grandes jugadas'} en momentos críticos.`)
  if (bad === 0) parts.push('No cometiste errores serios: buen trabajo de comprobación.')
  else if (cnt.blunder) parts.push(`Hubo ${cnt.blunder === 1 ? 'un error grave' : cnt.blunder + ' errores graves'}; repásalos con calma.`)
  const ph = analysis.phases && analysis.phases[me]
  if (ph) {
    const entries = Object.entries(ph).filter(([, v]) => v != null)
    if (entries.length >= 2) {
      entries.sort((a, b) => a[1] - b[1])
      const names = { opening: 'la apertura', middlegame: 'el medio juego', endgame: 'el final' }
      parts.push(`Tu fase más floja fue ${names[entries[0][0]]} (${Math.round(entries[0][1])} %) y la mejor, ${names[entries[entries.length - 1][0]]}.`)
    }
  }
  return parts.join(' ')
}
