// Achievements («logros»): small goals that reward steady, varied study. They are
// computed from the profile; newly reached ones are recorded with their date and
// announced with a toast (the first check after loading a profile is silent).
import { store } from '../core/store.js'
import { LESSONS, STEPS } from '../content/lessons.js'
import { DRILLS } from '../content/drills.js'
import { REPERTOIRE } from '../content/repertoire.js'
import { toast } from '../ui/components.js'

const games = (p) => p.stats.w + p.stats.d + p.stats.l
const lessonsDone = (p) => LESSONS.filter((l) => p.lessons[l.id] && p.lessons[l.id].done)
const stepDone = (p, n) => LESSONS.filter((l) => l.step === n).every((l) => p.lessons[l.id] && p.lessons[l.id].done && (!l.exam || p.lessons[l.id].passed))
const drillStarsOf = (p, id) => ((p.drills || {})[id] || {}).stars || 0
const rushBest = (p) => Math.max(0, ...Object.values(p.puzzles.rush || {}).map((v) => +v || 0))
const cycleDone = (p) => (p.puzzles.sets || []).some((s) => (s.cycles || []).some((c) => c.end))
const accBest = (p) => Math.max(0, ...((p.stats.accHist || []).map((x) => x[1])))

export const ACH_GROUPS = [
  ['partidas', 'Partidas'],
  ['revision', 'Revisión'],
  ['tactica', 'Táctica'],
  ['estudio', 'Lecciones y prácticas'],
  ['constancia', 'Constancia'],
]

export const ACHIEVEMENTS = [
  // partidas
  { id: 'game1', g: 'partidas', icon: 'play', title: 'Primera partida', desc: 'Juega tu primera partida contra un bot.', test: (p) => games(p) >= 1 },
  { id: 'win1', g: 'partidas', icon: 'trophy', title: 'Primera victoria', desc: 'Gana una partida a un bot.', test: (p) => p.stats.w >= 1 },
  { id: 'win10', g: 'partidas', icon: 'trophy', title: 'Diez victorias', desc: 'Gana diez partidas.', test: (p) => p.stats.w >= 10 },
  { id: 'win50', g: 'partidas', icon: 'trophy', title: 'Cincuenta victorias', desc: 'Gana cincuenta partidas.', test: (p) => p.stats.w >= 50 },
  { id: 'beat800', g: 'partidas', icon: 'bolt', title: 'Rival de 800', desc: 'Gana sin ayudas a un bot de 800 o más.', test: (p) => (p.stats.bestWin || 0) >= 800 },
  { id: 'beat1200', g: 'partidas', icon: 'bolt', title: 'Rival de 1200', desc: 'Gana sin ayudas a un bot de 1200 o más.', test: (p) => (p.stats.bestWin || 0) >= 1200 },
  { id: 'beat1600', g: 'partidas', icon: 'bolt', title: 'Rival de 1600', desc: 'Gana sin ayudas a un bot de 1600 o más.', test: (p) => (p.stats.bestWin || 0) >= 1600 },
  { id: 'beat2000', g: 'partidas', icon: 'bolt', title: 'Rival de 2000', desc: 'Gana sin ayudas a un bot de 2000 o más.', test: (p) => (p.stats.bestWin || 0) >= 2000 },
  { id: 'elo1000', g: 'partidas', icon: 'chart', title: 'Elo 1000', desc: 'Llega a 1000 de Elo estimado contra los bots.', test: (p) => p.ratings.bot.n >= 5 && p.ratings.bot.r >= 1000 },
  { id: 'elo1400', g: 'partidas', icon: 'chart', title: 'Elo 1400', desc: 'Llega a 1400 de Elo estimado contra los bots.', test: (p) => p.ratings.bot.n >= 5 && p.ratings.bot.r >= 1400 },
  { id: 'elo1800', g: 'partidas', icon: 'chart', title: 'Elo 1800', desc: 'Llega a 1800 de Elo estimado contra los bots.', test: (p) => p.ratings.bot.n >= 5 && p.ratings.bot.r >= 1800 },
  // revisión
  { id: 'review1', g: 'revision', icon: 'analysis', title: 'Autocrítica', desc: 'Revisa tu primera partida.', test: (p) => (p.stats.analyzed || 0) >= 1 },
  { id: 'review10', g: 'revision', icon: 'analysis', title: 'Como Botvinnik', desc: 'Revisa diez de tus partidas.', test: (p) => (p.stats.analyzed || 0) >= 10 },
  { id: 'self1', g: 'revision', icon: 'eye', title: 'Ojo clínico', desc: 'En tu autoanálisis, acierta cuál fue tu mayor error.', test: (p) => ((p.stats.selfReview || {}).hit || 0) >= 1 },
  { id: 'acc90', g: 'revision', icon: 'check', title: 'Partida precisa', desc: 'Consigue un 90 % de precisión en una partida revisada.', test: (p) => accBest(p) >= 90 },
  // táctica
  { id: 'pz10', g: 'tactica', icon: 'puzzle', title: 'Primeros problemas', desc: 'Resuelve 10 problemas.', test: (p) => p.puzzles.solved >= 10 },
  { id: 'pz100', g: 'tactica', icon: 'puzzle', title: 'Cien problemas', desc: 'Resuelve 100 problemas.', test: (p) => p.puzzles.solved >= 100 },
  { id: 'pz500', g: 'tactica', icon: 'puzzle', title: 'Quinientos problemas', desc: 'Resuelve 500 problemas.', test: (p) => p.puzzles.solved >= 500 },
  { id: 'pz1000', g: 'tactica', icon: 'puzzle', title: 'Mil problemas', desc: 'Resuelve 1000 problemas.', test: (p) => p.puzzles.solved >= 1000 },
  { id: 'pzstreak10', g: 'tactica', icon: 'fire', title: 'Racha de diez', desc: 'Resuelve 10 problemas seguidos sin fallar.', test: (p) => p.puzzles.bestStreak >= 10 },
  { id: 'pzr1200', g: 'tactica', icon: 'chart', title: 'Táctica 1200', desc: 'Llega a 1200 de puntuación de táctica.', test: (p) => p.ratings.puzzle.n >= 10 && p.ratings.puzzle.r >= 1200 },
  { id: 'pzr1500', g: 'tactica', icon: 'chart', title: 'Táctica 1500', desc: 'Llega a 1500 de puntuación de táctica.', test: (p) => p.ratings.puzzle.n >= 10 && p.ratings.puzzle.r >= 1500 },
  { id: 'pzr1800', g: 'tactica', icon: 'chart', title: 'Táctica 1800', desc: 'Llega a 1800 de puntuación de táctica.', test: (p) => p.ratings.puzzle.n >= 10 && p.ratings.puzzle.r >= 1800 },
  { id: 'daily1', g: 'tactica', icon: 'puzzle', title: 'Problema del día', desc: 'Resuelve el problema del día.', test: (p) => (p.stats.dailySolved || 0) >= 1 },
  { id: 'daily7', g: 'tactica', icon: 'puzzle', title: 'Siete problemas del día', desc: 'Resuelve el problema del día siete veces.', test: (p) => (p.stats.dailySolved || 0) >= 7 },
  { id: 'rush15', g: 'tactica', icon: 'clock', title: 'Contrarreloj: 15', desc: 'Consigue 15 puntos en una contrarreloj.', test: (p) => rushBest(p) >= 15 },
  { id: 'cycle1', g: 'tactica', icon: 'repeat', title: 'Pájaro carpintero', desc: 'Completa un ciclo entero de problemas.', test: (p) => cycleDone(p) },
  // lecciones y prácticas
  { id: 'placement', g: 'estudio', icon: 'target', title: 'Punto de partida', desc: 'Haz la prueba de nivel.', test: (p) => !!p.placement },
  { id: 'lesson1', g: 'estudio', icon: 'lessons', title: 'Primera lección', desc: 'Completa una lección.', test: (p) => lessonsDone(p).length >= 1 },
  { id: 'exam1', g: 'estudio', icon: 'trophy', title: 'Primer examen superado', desc: 'Supera el examen de cualquier paso (70 % o más).', test: (p) => LESSONS.some((l) => l.exam && p.lessons[l.id] && p.lessons[l.id].passed) },
  ...STEPS.map((st) => ({ id: 'step' + st.n, g: 'estudio', icon: 'book', title: `Paso ${st.n} completado`, desc: `Completa todas las lecciones del ${st.title.split(':')[0]} y supera su examen.`, test: (p) => stepDone(p, st.n) })),
  { id: 'vision20', g: 'estudio', icon: 'eye', title: 'Ojo de águila', desc: 'Consigue 20 aciertos en Coordenadas (Prácticas).', test: (p) => Math.max((p.vision || {}).w || 0, (p.vision || {}).b || 0) >= 20 },
  { id: 'drill1', g: 'estudio', icon: 'target', title: 'Manos a la obra', desc: 'Completa una práctica.', test: (p) => DRILLS.some((d) => drillStarsOf(p, d.id) > 0) },
  { id: 'mates3', g: 'estudio', icon: 'trophy', title: 'Maestro del mate', desc: 'Tres estrellas en todos los mates básicos de Prácticas.', test: (p) => DRILLS.filter((d) => d.group === 'mates').every((d) => drillStarsOf(p, d.id) === 3) },
  { id: 'drillsall', g: 'estudio', icon: 'trophy', title: 'Todas las prácticas', desc: 'Consigue al menos una estrella en todas las prácticas.', test: (p) => DRILLS.every((d) => drillStarsOf(p, d.id) > 0) },
  { id: 'rep1', g: 'estudio', icon: 'openings', title: 'Primera línea', desc: 'Entrena una línea de tu repertorio.', test: (p) => Object.keys(p.repertoire || {}).length >= 1 },
  { id: 'rep10', g: 'estudio', icon: 'openings', title: 'Repertorio en marcha', desc: 'Entrena diez líneas distintas del repertorio.', test: (p) => REPERTOIRE.filter((l) => (p.repertoire || {})[l.id]).length >= 10 },
  { id: 'coach', g: 'estudio', icon: 'sparkle', title: 'Alumno curioso', desc: 'Hazle una pregunta a tu coach.', test: (p) => (p.stats.coachQuestions || 0) >= 1 },
  // constancia
  { id: 'streak3', g: 'constancia', icon: 'fire', title: 'Tres días seguidos', desc: 'Estudia o juega tres días seguidos.', test: (p) => p.streak.best >= 3 },
  { id: 'streak7', g: 'constancia', icon: 'fire', title: 'Una semana', desc: 'Siete días seguidos de estudio.', test: (p) => p.streak.best >= 7 },
  { id: 'streak30', g: 'constancia', icon: 'fire', title: 'Un mes', desc: 'Treinta días seguidos de estudio.', test: (p) => p.streak.best >= 30 },
]

let baselineFor = null
let timer = null

/** Record newly reached achievements; returns the new ones. */
export function checkAchievements({ silent = false } = {}) {
  const p = store.profile
  p.achievements = p.achievements || {}
  const fresh = []
  for (const a of ACHIEVEMENTS) {
    if (p.achievements[a.id]) continue
    let ok = false
    try {
      ok = !!a.test(p)
    } catch (e) {
      ok = false
    }
    if (ok) fresh.push(a)
  }
  if (!fresh.length) return []
  const now = Date.now()
  store.mutate((pr) => {
    pr.achievements = pr.achievements || {}
    for (const a of fresh) pr.achievements[a.id] = now
  })
  if (!silent) fresh.slice(0, 3).forEach((a, i) => setTimeout(() => toast(`Logro desbloqueado: ${a.title}`, 3600), i * 900))
  return fresh
}

/** Watch the profile and announce new achievements. */
export function initAchievements() {
  baselineFor = store.profile
  checkAchievements({ silent: true })
  store.on((w) => {
    if (w !== 'profile') return
    clearTimeout(timer)
    timer = setTimeout(() => {
      // a different profile object (e.g. synced from the account): baseline silently
      const silent = baselineFor !== store.profile
      baselineFor = store.profile
      checkAchievements({ silent })
    }, 400)
  })
}
