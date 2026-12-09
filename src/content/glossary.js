// Glossary of chess terms used in the app (Lecciones → Glosario, and offline coach answers).
export const GLOSSARY = [
  ['Ahogado', 'El bando que mueve no está en jaque pero no tiene ninguna jugada legal. Son tablas.'],
  ['Alfil bueno / alfil malo', 'Un alfil es «malo» cuando sus propios peones están en casillas de su color y le tapan las diagonales; «bueno» en el caso contrario.'],
  ['Apertura', 'La primera fase de la partida: desarrollo de las piezas, lucha por el centro y enroque.'],
  ['Ataque a la descubierta', 'Al mover una pieza se destapa el ataque de otra de largo alcance que estaba detrás.'],
  ['Calidad', 'La diferencia entre una torre y una pieza menor. «Ganar la calidad» es cambiar un alfil o caballo por una torre.'],
  ['Casillas clave', 'En los finales de rey y peón, las casillas que, si las ocupa el rey del bando fuerte, aseguran la coronación.'],
  ['Clavada', 'Una pieza no puede moverse (o no le conviene) porque dejaría expuesta otra más valiosa detrás. Absoluta si detrás está el rey.'],
  ['Columna abierta', 'Columna sin peones. Las torres son más fuertes en columnas abiertas o semiabiertas (sin peones propios).'],
  ['Comprobación de seguridad', 'Antes de mover, revisar los jaques, capturas y amenazas que tendrá el rival tras tu jugada (Dan Heisman).'],
  ['Desarrollo', 'Sacar las piezas de sus casillas iniciales a casillas activas.'],
  ['Desequilibrio', 'Cualquier diferencia entre los dos bandos (material, estructura, piezas, espacio…). Según Silman, los planes se basan en ellos.'],
  ['Desviación', 'Obligar a una pieza rival a abandonar la casilla o línea que defendía.'],
  ['Despeje', 'Apartar una pieza propia para dejar libre una casilla o una línea a otra.'],
  ['Elo', 'Sistema de puntuación que estima la fuerza relativa de los jugadores.'],
  ['Enfilada', 'Ataque a una pieza valiosa que, al apartarse, deja expuesta otra que estaba detrás.'],
  ['Enroque', 'Jugada especial de rey y torre que pone el rey a salvo y activa la torre.'],
  ['Fianchetto', 'Desarrollo del alfil en la gran diagonal tras mover el peón de caballo (g3 y Ag2, o b3 y Ab2).'],
  ['Final', 'La última fase de la partida, con pocas piezas. El rey se vuelve una pieza activa.'],
  ['Gambito', 'Apertura en la que se entrega un peón (o más) a cambio de desarrollo o iniciativa.'],
  ['Horquilla', 'Una pieza ataca a la vez a dos o más piezas rivales.'],
  ['Iniciativa', 'Poder hacer amenazas que obligan al rival a responder en vez de seguir su propio plan.'],
  ['Jaque perpetuo', 'Serie de jaques de la que el rey no puede escapar. Se acaba en tablas.'],
  ['Jugada intermedia', 'Jugada inesperada (a menudo un jaque) que se intercala antes de la respuesta que parecía obligada. En alemán, «Zwischenzug».'],
  ['Jugadas candidatas', 'Las dos o tres jugadas razonables que conviene analizar antes de decidir (Kotov).'],
  ['Mate del pasillo', 'Mate en la última fila contra un rey encerrado por sus propios peones.'],
  ['Medio juego', 'La fase central de la partida, tras la apertura: planes, ataques y táctica.'],
  ['Oposición', 'Reyes en la misma fila o columna con una casilla en medio. La tiene el que no tiene que mover.'],
  ['Pareja de alfiles', 'Tener los dos alfiles contra alfil y caballo (o dos caballos). Suele ser una ventaja en posiciones abiertas.'],
  ['Peón aislado', 'Peón sin peones propios en las columnas vecinas: nadie puede defenderlo con un peón.'],
  ['Peón doblado', 'Dos peones del mismo bando en la misma columna.'],
  ['Peón pasado', 'Peón sin peones rivales delante ni en las columnas vecinas. Cuanto más avanzado, más peligroso.'],
  ['Peón retrasado', 'Peón que se ha quedado atrás respecto a sus vecinos y no puede avanzar sin perderse.'],
  ['Pieza colgada', 'Pieza atacada y sin defensa suficiente.'],
  ['Profilaxis', 'Jugada que impide el plan del rival antes de que lo ejecute.'],
  ['Puesto avanzado', 'Casilla en el campo rival, protegida por un peón propio, desde la que ningún peón enemigo puede expulsar a tu pieza.'],
  ['Rayos X', 'Una pieza actúa a través de otra que está en su línea, porque esta se apartará al capturar.'],
  ['Regla del cuadrado', 'Método para saber si un rey alcanza a un peón pasado sin ayuda.'],
  ['Ruptura', 'Avance de peón que abre la posición o crea un peón pasado.'],
  ['Sacrificio', 'Entregar material a cambio de algo más valioso: mate, iniciativa, recuperar más material…'],
  ['Séptima fila', 'La segunda fila del rival. Una torre allí ataca peones y encierra al rey.'],
  ['Tablas', 'Empate: por ahogado, triple repetición, regla de las 50 jugadas, material insuficiente o acuerdo.'],
  ['Tempo (tiempo)', 'Una jugada. «Ganar un tiempo» es mejorar tu posición mientras el rival pierde una jugada (por ejemplo, desarrollando una pieza con ataque a su dama).'],
  ['Trébuchet', 'Zugzwang mutuo de reyes y peones: quien tenga que mover pierde.'],
  ['Zugzwang', 'Situación en la que cualquier jugada empeora tu posición: estarías mejor si pudieras pasar.'],
]

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Glossary definitions whose term appears in a question. */
export function glossaryLookup(question) {
  const q = norm(question)
  return GLOSSARY.filter(([t]) => {
    const key = norm(t).split(/ \/| \(/)[0].trim()
    return key.length > 2 && new RegExp('(^|[^a-z])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(q)
  })
}
