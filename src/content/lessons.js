// Curriculum in six steps (structure inspired by the Dutch Step Method;
// all texts and exercises are original). Blocks:
//  text {md} · board {fen, arrows, circles, caption} · demo {fen, moves, notes}
//  stars {piece, start, stars, blockers} · puzzle {fen, solution, prompt, anyMate}
//  lichess {theme, min, max, count, prompt} · quiz {q, options, answer, explain, fen}
//  click {fen, q, answer:[squares], explain} · play {fen, goal, maxMoves, prompt}
//  candidates {fen | from:{theme,min,max}, prompt}
import { store } from '../core/store.js'
import paso1 from './lessons/paso1.js'
import paso2 from './lessons/paso2.js'
import paso3 from './lessons/paso3.js'
import paso4 from './lessons/paso4.js'
import paso5 from './lessons/paso5.js'
import paso6 from './lessons/paso6.js'
import londres from './lessons/londres.js'


export const STEPS = [
  { n: 1, title: 'Paso 1: Fundamentos', desc: 'Repaso de reglas: tablero, notación, movimientos, valor de las piezas, jaque mate, reglas especiales y tablas.' },
  { n: 2, title: 'Paso 2: Primeros principios', desc: 'Cómo empezar bien la partida, contar atacantes y defensores, pensar con seguridad, los mates básicos, las trampas más comunes y cómo revisar tus partidas.' },
  { n: 3, title: 'Paso 3: Táctica básica', desc: 'Los motivos tácticos que deciden la mayoría de partidas: horquilla, clavada, enfilada, descubierta, eliminar al defensor, patrones de mate y piezas atrapadas.' },
  { n: 4, title: 'Paso 4: Finales esenciales', desc: 'Rey y peón, oposición, rey activo, peones pasados, finales de torre, dama contra peón y finales de piezas menores.' },
  { n: 5, title: 'Paso 5: Estrategia', desc: 'Cómo pensar una jugada, desequilibrios, las tres preguntas, estructura de peones, piezas buenas y malas, columnas, ataque al rey, convertir una ventaja y defenderse.' },
  { n: 6, title: 'Paso 6: Táctica avanzada y cálculo', desc: 'Desviación, atracción, jugadas intermedias y tranquilas, zugzwang, sacrificios, interferencia, rayos X, mates en tres, cálculo y visualización.' },
]

export const LESSONS = [...paso1, ...paso2, ...paso3, ...paso4, ...paso5, ...paso6]

/** Opening courses: lessons with the same blocks, shown in Aperturas and kept out of the six steps. */
export const COURSES = [
  {
    id: 'londres',
    guide: 'g-londres',
    title: 'Curso del Sistema Londres',
    desc: 'Quince lecciones interactivas con las ideas de la apertura: la formación, las jugadas típicas, los planes del medio juego según la estructura, los golpes tácticos, las respuestas de las negras, las ideas con h4, el juego en el flanco de dama, las maniobras de la dama, los finales típicos, partidas modelo comentadas y los ejercicios del libro de de Prado.',
    lessons: londres,
  },
]
export const COURSE_LESSONS = COURSES.flatMap((c) => c.lessons)

export function lessonById(id) {
  return LESSONS.find((l) => l.id === id) || COURSE_LESSONS.find((l) => l.id === id)
}

export const courseById = (id) => COURSES.find((c) => c.id === id) || null

const isDone = (p, l) => !!(p.lessons[l.id] && p.lessons[l.id].done)

/** Lessons of the six-step curriculum completed (courses not counted). */
export const lessonsDone = (p) => LESSONS.filter((l) => isDone(p, l)).length

/** Next lesson of a course: the first pending one after `afterId`, else the first pending one. */
export function nextCourseLesson(course, afterId = null) {
  const p = store.profile
  const ls = course.lessons
  const from = afterId ? ls.findIndex((l) => l.id === afterId) + 1 : 0
  return ls.slice(from).find((l) => !isDone(p, l)) || ls.find((l) => !isDone(p, l) && l.id !== afterId) || null
}

/** Next lesson to study according to progress and starting step. */
export function nextLesson() {
  const p = store.profile
  const start = p.startStep || 1
  const pending = LESSONS.filter((l) => !(p.lessons[l.id] && p.lessons[l.id].done))
  if (!pending.length) return null
  return pending.find((l) => l.step >= start) || pending[0]
}
