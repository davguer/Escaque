// Ejercicios del capítulo 2 («Developing Board Vision») de Dan Heisman,
// Everyone's 2nd Chess Book (Thinkers' Press, ed. revisada 2005), apartados 2.1
// y 2.2. Solo se guardan como datos las posiciones y las soluciones que da el
// libro; las explicaciones son nuestras. Posiciones transcritas de los diagramas
// y comprobadas con tests/validate-heisman.mjs (rutas mínimas, mates, legalidad).

export const BOOK = {
  title: "Everyone's 2nd Chess Book",
  author: 'Dan Heisman',
  cite: "Dan Heisman, Everyone's 2nd Chess Book, cap. 2",
}

// kind:
//  hunt    — una pieza debe capturar el objetivo en el mínimo de jugadas (sin
//            reglas de ajedrez: los peones propios son obstáculos). routes: true
//            pide encontrar todas las rutas mínimas distintas.
//  random  — caza del peón con posiciones al azar (pieza elegible).
//  field   — «campos de fuerza»: marca todas las casillas que controla la pieza.
//  tour    — test «Chess IQ»: recorrer casillas en orden, cronometrado.
//  mateSq  — marca todas las jugadas de la pieza que dan mate (chess.js).
//  ladder  — la escalera de dos torres paso a paso (posición y línea del libro).
//  engine  — dar mate contra Stockfish (usa src/logic/vsengine.js).
export const BOOK_GROUPS = [
  {
    id: '2.1',
    title: '2.1 · Ver cómo se mueven las piezas',
    desc: 'Ejercicios con una sola pieza (y obstáculos) para que el tablero se «vea» solo: cazar peones, campos de fuerza y laberintos del caballo.',
  },
  {
    id: '2.2',
    title: '2.2 · Ver el jaque mate',
    desc: 'Reconocer qué es mate y qué no, y darlo con las piezas básicas.',
  },
]

export const BOOK_EX = [
  // ------------------------------------------------------------- 2.1 #1 --
  {
    id: 'h-hunt',
    group: '2.1',
    num: 1,
    kind: 'random',
    title: 'Caza del peón',
    page: 27,
    intro: 'Una pieza blanca y un peón negro en un tablero vacío. Captura el peón con el **mínimo** de jugadas. El libro recomienda practicarlo con cada pieza en orden de dificultad: torre, alfil, rey, dama y, por último, caballo.',
    pieces: ['R', 'B', 'K', 'Q', 'N'],
    rounds: 10,
  },
  // ------------------------------------------------------------- 2.1 #2 --
  {
    id: 'h-obst-1',
    group: '2.1',
    num: 2,
    kind: 'hunt',
    title: 'Caza con obstáculos (1/4)',
    page: 28,
    fen: '8/8/1p6/8/8/5R2/8/8 w - - 0 1',
    from: 'f3',
    target: 'b6',
    routes: true,
    intro: 'La torre puede capturar el peón en dos jugadas. Hay **dos** caminos: encuéntralos los dos.',
    book: 'Por f6 o por b3.',
  },
  {
    id: 'h-obst-2',
    group: '2.1',
    num: 2,
    kind: 'hunt',
    title: 'Caza con obstáculos (2/4)',
    page: 28,
    fen: '8/8/1p6/5P2/8/5R2/8/8 w - - 0 1',
    from: 'f3',
    target: 'b6',
    routes: true,
    intro: 'Ahora hay un peón blanco en f5: las casillas con peones blancos no se pueden atravesar ni ocupar. ¿Cómo capturas en dos jugadas?',
    book: 'Solo queda el camino por b3.',
  },
  {
    id: 'h-obst-3',
    group: '2.1',
    num: 2,
    kind: 'hunt',
    title: 'Caza con obstáculos (3/4)',
    page: 29,
    fen: '8/8/1p6/5P2/8/2P2R2/8/8 w - - 0 1',
    from: 'f3',
    target: 'b6',
    intro: 'Con otro obstáculo en c3 ya no hay camino de dos jugadas. Encuentra uno de tres.',
    book: 'Hacen falta tres jugadas; sirve cualquier primera jugada legal.',
  },
  {
    id: 'h-obst-4',
    group: '2.1',
    num: 2,
    kind: 'hunt',
    title: 'Caza con obstáculos (4/4)',
    page: 29,
    fen: '8/8/1p2P3/5P2/3P4/2P2R2/4P3/8 w - - 0 1',
    from: 'f3',
    target: 'b6',
    routes: true,
    intro: 'Tras bloquear los demás caminos de tres jugadas, solo queda uno. ¿Cuál?',
    book: 'Solo en tres jugadas y por f1.',
  },
  {
    id: 'h-obst-r',
    group: '2.1',
    num: 2,
    kind: 'random',
    title: 'Caza con obstáculos al azar',
    page: 28,
    intro: 'Como el ejercicio anterior, pero con posiciones nuevas cada vez: la pieza blanca, un peón negro y varios peones blancos que estorban.',
    pieces: ['R', 'B', 'Q', 'K', 'N'],
    obstacles: 6,
    rounds: 10,
  },
  // ------------------------------------------------------------- 2.1 #3 --
  {
    id: 'h-field',
    group: '2.1',
    num: 3,
    kind: 'field',
    title: 'Campos de fuerza',
    page: 29,
    intro: 'El libro usa reglas para marcar las líneas de fuerza que salen de una pieza. Aquí marcas tú **todas las casillas** a las que puede ir (o capturar) la pieza blanca. Los peones blancos bloquean; los negros se pueden capturar.',
    pieces: ['R', 'B', 'Q', 'N', 'K'],
    rounds: 8,
  },
  // ------------------------------------------------------------- 2.1 #4 --
  {
    id: 'h-ntour',
    group: '2.1',
    num: 4,
    kind: 'random',
    title: 'Viajes del caballo',
    page: 29,
    intro: 'Lleva el caballo a la casilla marcada (el peón negro) con el mínimo de saltos. Para empezar, sin obstáculos.',
    pieces: ['N'],
    minDist: 2,
    rounds: 10,
  },
  {
    id: 'h-corner',
    group: '2.1',
    num: 4,
    kind: 'hunt',
    title: 'De esquina a esquina',
    page: 30,
    fen: '7p/8/8/8/8/8/8/N7 w - - 0 1',
    from: 'a1',
    target: 'h8',
    intro: 'La segunda variante del libro: el caballo va de una esquina a la opuesta. ¿Cuántos saltos hacen falta como mínimo?',
  },
  {
    id: 'h-iq',
    group: '2.1',
    num: 4,
    kind: 'tour',
    title: 'El test «Chess IQ»',
    page: 30,
    fen: '7n/8/2P2P2/8/8/2P2P2/8/8 w - - 0 1',
    from: 'h8',
    intro: 'Con saltos de caballo, recorre en orden todas las casillas: la fila 8 de derecha a izquierda, la 7 de izquierda a derecha, y así en zigzag hasta terminar en h1. **No puedes pisar** las casillas de los peones blancos **ni las que atacan**: esas se saltan en el recorrido. Se cronometra y cada intento de pisar una casilla prohibida suma 10 segundos.',
    book: 'Según el artículo original de Chess Life que cita el libro, hacerlo en cinco minutos o menos sería nivel de Maestro Internacional, y en tres o menos, de Gran Maestro (el autor lo cuenta con humor). Se hace dos veces seguidas: la mejora del segundo intento mide lo rápido que aprendes.',
  },
  // ------------------------------------------------------------- 2.1 #5 --
  {
    id: 'h-maze-a',
    group: '2.1',
    num: 5,
    kind: 'hunt',
    title: 'Laberinto A',
    page: 31,
    fen: 'N7/8/8/8/4P1P1/3P1P2/8/7k w - - 0 1',
    from: 'a8',
    target: 'h1',
    intro: 'Laberinto para principiantes. El caballo blanco tiene que «capturar» al rey negro. Los peones blancos son muros: no se pueden pisar (las casillas que atacan sí).',
    book: 'Nb6-a4-b2-d1-f2xh1',
  },
  {
    id: 'h-maze-b',
    group: '2.1',
    num: 5,
    kind: 'hunt',
    title: 'Laberinto B',
    page: 31,
    fen: 'k7/2P1P3/4PP2/4P3/1P1PP3/2PPP2P/5PP1/7N w - - 0 1',
    from: 'h1',
    target: 'a8',
    intro: 'Un laberinto fácil con muchas soluciones.',
    book: 'Ng3-f5-d6-c4-b6xa8',
  },
  {
    id: 'h-maze-c',
    group: '2.1',
    num: 5,
    kind: 'hunt',
    title: 'Laberinto C',
    page: 31,
    fen: '8/2P1P3/1P2PP2/3kP1P1/1P1P3P/2PPPN1P/4PPPP/8 w - - 0 1',
    from: 'f3',
    target: 'd5',
    intro: 'Algo más difícil, aunque también tiene muchas soluciones.',
    book: 'Nd2-e4-g3-h5-f4xd5',
  },
  {
    id: 'h-maze-d',
    group: '2.1',
    num: 5,
    kind: 'hunt',
    title: 'Laberinto D',
    page: 31,
    fen: '6kP/2P1P1PP/1PPPPP2/1P1PPPP1/PPPPP1PP/1P1PPN1P/4PPPP/8 w - - 0 1',
    from: 'f3',
    target: 'g8',
    intro: 'Aquí hay que dar un rodeo muy largo. Si se te atasca, el libro propone hacerlo más fácil quitando el peón de b4 o el de h8 (botón «Versión fácil»).',
    easier: ['b4', 'h8'],
    book: 'Nd2-f1-g3-h5-f4-g6-f8-d7-b8-a6-c5-b7-d8-f7-h6xg8',
  },
  {
    id: 'h-maze-e',
    group: '2.1',
    num: 5,
    kind: 'hunt',
    title: 'Laberinto E',
    page: 32,
    fen: '4P1P1/2PPP1P1/1PPPP3/PP1PPPP1/P2PPPPP/1P1PkN2/2PPP1P1/3P1P2 w - - 0 1',
    from: 'f3',
    target: 'e3',
    intro: 'El rey negro está pegado al caballo… pero un caballo nunca ataca una casilla vecina. El más difícil de todos.',
    book: 'Ng1-h3-f2-h1-g3-h5-f6-h7-f8-g6-h8-f7-d8-b7-c5-a6-b4-a2-c3-b1-a3-c4xe3',
  },
  // ------------------------------------------------------------------ 2.2 --
  {
    id: 'h-ladder',
    group: '2.2',
    kind: 'ladder',
    title: 'El mate por ejemplo: la escalera',
    page: 33,
    fen: '8/8/8/8/1k6/6R1/7R/7K w - - 0 1',
    line: ['Rh4+', 'Kb5', 'Rg5+', 'Kc6', 'Rh6+', 'Kd7', 'Rg7+', 'Ke8', 'Rh8#'],
    intro: 'La posición con la que el libro define el mate «por ejemplo»: las torres se turnan para dar jaque y el rey negro sube fila a fila hasta que ya no puede escapar. Juega tú las jugadas blancas; las negras son las del libro.',
  },
  {
    id: 'h-mate-q',
    group: '2.2',
    kind: 'mateSq',
    title: '¿Dónde da mate la dama?',
    page: 35,
    fen: '8/8/8/8/6Q1/8/5K2/7k w - - 0 1',
    from: 'g4',
    intro: 'El ejercicio del libro: marca **todas** las casillas a las que puede ir la dama dando jaque mate. Como en el libro, los aciertos quedan con un peón blanco y los fallos con uno negro.',
  },
  {
    id: 'h-mate-q2',
    group: '2.2',
    kind: 'mateSq',
    extra: true,
    title: '¿Dónde da mate la dama? (2)',
    fen: '7k/5K2/8/8/8/8/6Q1/8 w - - 0 1',
    from: 'g2',
    intro: 'Posición nuestra para seguir practicando la misma idea: marca todas las jugadas de dama que dan mate. Hay varias, y también varias que ahogan.',
  },
  {
    id: 'h-mate-r',
    group: '2.2',
    kind: 'mateSq',
    extra: true,
    title: '¿Dónde da mate la torre?',
    fen: '2k5/8/2K5/8/8/8/8/7R w - - 0 1',
    from: 'h1',
    intro: 'Posición nuestra. Con la torre los mates son pocos: encuentra todas las jugadas que lo son.',
  },
  {
    id: 'h-mate-q3',
    group: '2.2',
    kind: 'mateSq',
    extra: true,
    title: '¿Dónde da mate la dama? (3)',
    fen: '8/8/8/8/7Q/1K6/8/k7 w - - 0 1',
    from: 'h4',
    intro: 'Posición nuestra, con el rey negro en la esquina. Cuidado: alguna jugada de dama ahoga en vez de dar mate.',
  },
  {
    id: 'h-e-q',
    group: '2.2',
    kind: 'engine',
    title: 'Mate con dama y torre',
    fen: '8/8/8/3k4/8/8/8/Q3K2R w - - 0 1',
    goal: 'mate',
    maxMoves: 20,
    stars: [7, 10],
    intro: 'El libro pide saber dar los mates sencillos: dama, dama y torre, dos damas, dos torres y torre. Este es con dama y torre (posición nuestra): la misma escalera, todavía más rápida. Stockfish defiende.',
  },
  {
    id: 'h-e-2q',
    group: '2.2',
    kind: 'engine',
    title: 'Mate con dos damas',
    fen: '8/8/8/4k3/8/8/8/2Q1KQ2 w - - 0 1',
    goal: 'mate',
    maxMoves: 10,
    stars: [3, 5],
    intro: 'Dos damas (posición nuestra): con la escalera bastan muy pocas jugadas y no hace falta el rey. Stockfish defiende.',
  },
  {
    id: 'h-e-2r',
    group: '2.2',
    kind: 'engine',
    title: 'Mate con dos torres (libro)',
    fen: '8/8/8/8/1k6/6R1/7R/7K w - - 0 1',
    goal: 'mate',
    maxMoves: 20,
    stars: [7, 10],
    intro: 'La posición del libro, ahora contra Stockfish, que no sube «obediente» como en el ejemplo: si el rey se acerca a una torre, llévala al otro extremo.',
  },
]

export const bookExById = (id) => BOOK_EX.find((e) => e.id === id)

/** Squares of the Chess IQ tour, in order: rank 8 right→left, rank 7 left→right… */
export function tourOrder(blocked) {
  const out = []
  for (let r = 8; r >= 1; r--) {
    const files = 'abcdefgh'.split('')
    if (r % 2 === 0) files.reverse()
    for (const f of files) if (!blocked.has(f + r)) out.push(f + r)
  }
  return out
}
