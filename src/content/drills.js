// «Prácticas»: positions to play against Stockfish with a concrete goal, like the
// drills of a chess teacher. stars = [max user moves for 3 stars, for 2 stars];
// any success within maxMoves gives 1 star ('hold' drills: success = 3 stars).
// Positions are checked by tests/validate-drills.mjs and the star thresholds were
// calibrated with scripts/sim-drill.mjs (engine vs engine).

export const DRILL_GROUPS = [
  { id: 'mates', title: 'Mates básicos', desc: 'Los mates que hay que saber dar sin pensar: con dama, con dos torres, con torre y, como reto, con dos alfiles.' },
  { id: 'peones', title: 'Finales de peones', desc: 'Oposición, rupturas y el peón pasado alejado: los finales más frecuentes y más «matemáticos».' },
  { id: 'torres', title: 'Finales de torres', desc: 'La mitad de los finales de tus partidas serán de torres. La técnica de Lucena es imprescindible.' },
  { id: 'otros', title: 'Otros finales esenciales', desc: 'Dama contra peón en séptima: un final que aparece tras las carreras de peones.' },
  { id: 'ventaja', title: 'Convertir y rematar', desc: 'Ir ganando no es haber ganado: practica a rematar con material de más y a terminar un ataque contra un rival que se defiende bien.' },
  { id: 'defensa', title: 'Defender y salvar tablas', desc: 'Posiciones difíciles que se salvan con la técnica correcta. Aquí el objetivo es aguantar.' },
]

export const DRILLS = [
  // ---------------------------------------------------------------- mates
  {
    id: 'd-kqk',
    group: 'mates',
    title: 'Dama y rey contra rey',
    level: 1,
    fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    goal: 'mate',
    maxMoves: 30,
    stars: [13, 18],
    lesson: 'p2-5',
    intro: 'Con la dama a un salto de caballo del rey rival, enciérralo en un rectángulo cada vez más pequeño hasta llevarlo al borde. Entonces acerca tu rey y da mate. Cuidado con el ahogado: deja siempre una casilla libre al rey rival hasta el final.',
    tips: ['La dama sola no da mate: hace falta tu rey.', 'Cada jugada de dama debe quitar casillas, no dar jaques sin plan.'],
  },
  {
    id: 'd-2r',
    group: 'mates',
    title: 'La escalera con dos torres',
    level: 1,
    fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    goal: 'mate',
    maxMoves: 25,
    stars: [10, 14],
    lesson: 'p2-5',
    intro: 'Las dos torres se turnan: una corta una fila y la otra da jaque en la siguiente, como los peldaños de una escalera. No necesitas tu rey.',
    tips: ['Si el rey rival se acerca a una de tus torres, llévala al otro extremo de la fila.'],
  },
  {
    id: 'd-krk',
    group: 'mates',
    title: 'Torre y rey contra rey',
    level: 2,
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    goal: 'mate',
    maxMoves: 50,
    stars: [24, 32],
    lesson: 'p2-5',
    intro: 'La torre corta al rey rival en un rectángulo. Acerca tu rey hasta ponerlo enfrente del rival (oposición) y entonces el jaque de torre lo empuja una fila más. Si el rey rival no se pone enfrente, haz una jugada de espera con la torre.',
    tips: ['Protege la torre con el rey cuando el rival se acerque a ella.', 'Reducir el rectángulo es el objetivo de cada jugada.'],
  },
  {
    id: 'd-kbbk',
    group: 'mates',
    title: 'Reto: mate con dos alfiles',
    level: 3,
    known: true, // theoretical win: the engine sees no mate at moderate depth
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
    goal: 'mate',
    maxMoves: 50,
    stars: [30, 40],
    lesson: 'p2-5',
    intro: 'Los dos alfiles, uno junto al otro, forman una barrera en diagonal que el rey rival no puede cruzar. Tu rey ayuda a empujarlo hacia una esquina cualquiera, donde se da el mate. Es difícil: tómatelo como un reto.',
    tips: ['Coloca los alfiles en el centro, juntos, y acerca el rey.', 'En la esquina, cuidado con el ahogado.'],
  },
  // ---------------------------------------------------------------- peones
  {
    id: 'd-kpk',
    group: 'peones',
    title: 'Rey y peón: gana con la oposición',
    level: 2,
    fen: '8/8/4k3/8/3K4/4P3/8/8 w - - 0 1',
    goal: 'promote',
    maxMoves: 20,
    stars: [12, 16],
    lesson: 'p4-2',
    intro: 'Antes de empujar el peón, lleva tu rey delante de él, a una casilla clave (dos filas por delante del peón). La primera jugada es la decisiva: toma la oposición.',
    tips: ['Si empujas el peón demasiado pronto, son tablas.', 'Los reyes enfrentados con una casilla en medio: pierde el que tiene que mover.'],
  },
  {
    id: 'd-break',
    group: 'peones',
    title: 'La ruptura de tres contra tres',
    level: 2,
    fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
    goal: 'promote',
    maxMoves: 8,
    stars: [5, 6],
    lesson: 'p4-4',
    intro: 'El rey negro está lejos. Hay una ruptura que corona un peón por la fuerza, sacrificando los otros dos. ¿Cuál debe avanzar primero?',
    tips: ['Empieza por el peón del centro.'],
  },
  {
    id: 'd-outside',
    group: 'peones',
    title: 'El peón pasado alejado',
    level: 2,
    fen: '8/5p1p/6p1/3k4/P7/3K2P1/5P1P/8 w - - 0 1',
    goal: 'win',
    maxMoves: 40,
    stars: [18, 26],
    lesson: 'p4-3',
    intro: 'Tienes un peón pasado alejado en la columna a. El rey negro puede pararlo, pero no puede vigilar los dos flancos a la vez. El plan clásico: empuja el peón para llevarte al rey rival hacia ese lado y, mientras tanto, tu rey entra por el otro flanco, se come los peones y corona uno.',
    tips: ['El peón alejado es un señuelo: no hace falta que corone él.', 'Cuando el rey negro vaya a por el peón, tu rey ya debe estar camino de f7 y h7.'],
  },
  // ---------------------------------------------------------------- torres
  {
    id: 'd-lucena',
    group: 'torres',
    title: 'Lucena: construye el puente',
    level: 2,
    fen: '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1',
    goal: 'promote',
    maxMoves: 25,
    stars: [12, 16],
    lesson: 'p4-5',
    intro: 'Tu rey está delante de su peón, pero no puede salir por los jaques de la torre rival. La técnica: torre a la cuarta fila (Td4), saca el rey y, cuando lleguen los jaques, tapa con la torre: es el «puente».',
    tips: ['La primera jugada es Td4.', 'El rey sale por el lado contrario a la torre rival.'],
  },
  // ---------------------------------------------------------------- otros
  {
    id: 'd-qvp',
    group: 'otros',
    title: 'Dama contra peón en séptima',
    level: 2,
    fen: '7K/8/8/8/1Q6/8/3pk3/8 w - - 0 1',
    goal: 'capture',
    maxMoves: 30,
    stars: [18, 24],
    lesson: 'p4-7',
    intro: 'Con jaques y clavadas, obliga al rey rival a ponerse delante de su propio peón. Cada vez que lo haga, ganas un tiempo para acercar tu rey. Cuando tu rey esté cerca, el peón cae.',
    tips: ['Busca jaques que lleven la dama a la columna del peón o delante de él.'],
  },
  // ---------------------------------------------------------------- ventaja
  {
    id: 'd-xrook',
    group: 'ventaja',
    title: 'Una torre de más en el final',
    level: 1,
    fen: '6k1/5pp1/7p/8/8/8/5PPP/R5K1 w - - 0 1',
    goal: 'win',
    maxMoves: 40,
    stars: [20, 28],
    lesson: 'p5-8',
    intro: 'Con una torre de más, el plan es sencillo: activa la torre, crea un peón pasado y corónalo con la ayuda de tu rey. Antes de nada, comprueba que tu fila de atrás está a salvo.',
    tips: ['Torre a la séptima o detrás de tu peón pasado.', 'Tu rey también ataca en el final.'],
  },
  {
    id: 'd-attack1',
    group: 'ventaja',
    title: 'Remata el ataque: la columna h',
    level: 2,
    fen: 'r4rk1/1p3ppp/p7/3Np3/6b1/4P3/PPP3P1/2KR3R w - - 0 18',
    goal: 'mate',
    maxMoves: 8,
    stars: [4, 6],
    lesson: 'p3-7',
    intro: 'Tus torres y tu caballo apuntan al enroque negro. Hay un mate forzado en cuatro jugadas si encuentras la combinación; si no, el motor se defenderá.',
    tips: ['Empieza con un jaque de caballo que empuje al rey a la esquina.', 'La columna h es la clave.'],
  },
  {
    id: 'd-attack2',
    group: 'ventaja',
    title: 'Remata el ataque: sacrificios en g6',
    level: 3,
    fen: '3r1rk1/7p/2p3p1/p3p3/Pn2P1R1/1P1Pq3/1P5Q/1K4R1 w - - 0 31',
    goal: 'mate',
    maxMoves: 8,
    stars: [4, 6],
    lesson: 'p6-4',
    intro: 'Tu rival amenaza tu rey, pero mueves tú y tus piezas pesadas apuntan a g6. Con jaques continuos hay mate en cuatro: no le des tiempo a contraatacar.',
    tips: ['Solo sirven jugadas con jaque.', 'Las dos torres y la dama trabajan juntas en las columnas g y h.'],
  },
  // ---------------------------------------------------------------- defensa
  {
    id: 'd-kpk-hold',
    group: 'defensa',
    title: 'Rey contra rey y peón',
    level: 2,
    fen: '8/8/4k3/8/3K4/4P3/8/8 b - - 0 1',
    goal: 'hold',
    maxMoves: 15,
    lesson: 'p4-2',
    intro: 'Juegas con negras. Quédate delante del peón y, cuando el rey blanco se acerque, colócate enfrente de él (oposición). Ahora mismo, una sola jugada salva la partida.',
    tips: ['Fíjate en la posición del rey blanco, no en la del peón.'],
  },
  {
    id: 'd-philidor',
    group: 'defensa',
    title: 'La defensa de Philidor',
    level: 2,
    fen: '4k3/1R6/7r/3KP3/8/8/8/8 b - - 0 1',
    goal: 'hold',
    maxMoves: 15,
    lesson: 'p4-5',
    intro: 'Juegas con negras. Tu torre vigila la sexta fila para que el rey blanco no pase. Cuando el peón avance a la sexta, la torre se va a la primera fila y da jaques desde lejos.',
    tips: ['No muevas la torre de la sexta fila hasta que avance el peón.'],
  },
  {
    id: 'd-wrongb',
    group: 'defensa',
    title: 'El alfil equivocado',
    level: 1,
    fen: '8/8/8/8/1b1k3p/5K2/8/8 w - - 0 1',
    goal: 'hold',
    maxMoves: 10,
    lesson: 'p4-6',
    intro: 'Las negras tienen alfil y peón de más, pero su alfil es de casillas oscuras y no controla h1, la casilla de coronación. Lleva tu rey a la esquina y no salgas de allí.',
    tips: ['Camino a h1: Rg2 y Rh1.'],
  },
]

export function drillById(id) {
  return DRILLS.find((d) => d.id === id)
}

/** Stars for a result. */
export function drillStars(d, ok, userMoves) {
  if (!ok) return 0
  if (d.goal === 'hold') return 3
  if (userMoves <= d.stars[0]) return 3
  if (userMoves <= d.stars[1]) return 2
  return 1
}
