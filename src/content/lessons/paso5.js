// Paso 5 · Estrategia: pensar una jugada, desequilibrios, estructura, piezas y planes.

export default [
  {
    id: 'p5-1',
    step: 5,
    title: 'Cómo pensar una jugada',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'El gran maestro Alexander Kotov, en *Piense como un gran maestro* (1971), propuso elegir primero varias **jugadas candidatas** y analizarlas después una por una, en vez de saltar de idea en idea. Combinado con la comprobación de seguridad de Heisman, queda este proceso, que puedes usar en cada jugada importante:\n\n1. **¿Qué amenaza la última jugada del rival?** (Si no lo sabes, no sigas.)\n2. **Jaques, capturas y amenazas** de los dos bandos.\n3. Elige **2 o 3 candidatas** (incluye siempre las forzantes, aunque parezcan raras).\n4. Calcula cada una hasta una posición tranquila y **compáralas**: ¿cuál deja mejor posición?\n5. Antes de mover, **comprueba que la elegida es segura** (otra vez jaques, capturas y amenazas del rival).\n\nEn posiciones tranquilas, sin táctica, cambia el paso 4 por un plan (lo verás en la lección de las tres preguntas).\n\n> Kotov describe un error muy humano: calcular una línea, luego otra, volver a la primera… y acabar jugando por impulso una tercera que no has mirado. Hacer la lista de candidatas al principio lo evita.',
      },
      { t: 'candidates', from: { theme: 'middlegame', min: 900, max: 1300 }, prompt: 'Haz tres jugadas candidatas en el tablero.' },
      { t: 'candidates', from: { theme: 'opening', min: 900, max: 1300 }, prompt: 'Otra posición: elige tres candidatas.' },
      { t: 'candidates', from: { theme: 'endgame', min: 900, max: 1300 }, prompt: 'Y un final: tres candidatas.' },
      {
        t: 'text',
        md: '**Cuánto tiempo pensar.** No todas las jugadas merecen lo mismo:\n\n- Jugadas obvias (recapturas forzadas, la única salida de un jaque): rápido, pero con la comprobación de seguridad.\n- Momentos críticos (sacrificios, cambios de dama, el paso a un final, la primera jugada tras la apertura): ahí invierte el tiempo.\n\nEn las partidas contra los bots, elige ritmos lentos (15+10 o sin reloj) para practicar este proceso sin prisas.',
      },
    ],
  },
  {
    id: 'p5-2',
    step: 5,
    title: 'Los desequilibrios',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Jeremy Silman (*How to Reassess Your Chess*) propone hacer planes a partir de los **desequilibrios**: las diferencias entre los dos bandos. Los principales:\n\n- **Piezas menores**: alfil contra caballo, la pareja de alfiles, un alfil bueno contra uno malo.\n- **Estructura de peones**: peones aislados, doblados, retrasados o pasados.\n- **Espacio**: quién controla más casillas en el campo rival.\n- **Material**.\n- **Control de una columna** o de una **casilla débil** clave.\n- **Desarrollo** e **iniciativa**.\n- **Seguridad del rey**.\n\nEl método es sencillo: identifica qué desequilibrios te favorecen y haz jugadas que los **aumenten**. Si tienes más desarrollo, abre la posición antes de que el rival se organice; si tu rival tiene peones débiles, cambia piezas y atácalos en el final; si tienes más espacio, evita cambios que liberen al rival.\n\n> Los desequilibrios **temporales** (desarrollo, iniciativa) hay que aprovecharlos ya; los **permanentes** (estructura de peones, alfil contra caballo) pueden esperar.',
      },
      { t: 'quiz', fen: 'r4rk1/p4ppp/2p5/2p5/8/8/PPP2PPP/R4RK1 w - - 0 1', q: '¿Qué desequilibrio favorece a las blancas?', options: ['La estructura de peones: las negras tienen peones doblados en la columna c', 'El material: tienen un peón más', 'El desarrollo: tienen más piezas fuera'], answer: 0, explain: 'El material está igualado, pero los peones doblados de las negras son una debilidad a largo plazo, sobre todo en el final.' },
      { t: 'quiz', q: 'Tienes más piezas desarrolladas y el rey rival sigue en el centro. ¿Qué plan encaja?', options: ['Abrir la posición para atacar antes de que se organice', 'Cerrar el centro con peones', 'Cambiar damas cuanto antes'], answer: 0, explain: 'La ventaja de desarrollo es temporal: se aprovecha abriendo líneas.' },
      { t: 'quiz', q: 'Tienes la pareja de alfiles contra alfil y caballo, en una posición abierta. ¿Qué te conviene?', options: ['Mantener la posición abierta y cambiar las otras piezas', 'Cerrar el centro con peones', 'Cambiar un alfil cuanto antes'], answer: 0, explain: 'Los alfiles brillan en posiciones abiertas y en finales con peones en los dos flancos.' },
    ],
  },
  {
    id: 'p5-7',
    step: 5,
    title: 'Las tres preguntas',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '¿Qué hacer cuando no hay táctica? El entrenador Jacob Aagaard (en su serie *Grandmaster Preparation*) propone tres preguntas para orientarte en cualquier posición tranquila:\n\n1. **¿Dónde están las debilidades?** Peones aislados o retrasados, casillas sin defensa, un rey expuesto: son tus objetivos (y los del rival).\n2. **¿Cuál es mi peor pieza?** Mejorarla suele ser el mejor plan cuando no sabes qué hacer.\n3. **¿Qué quiere hacer mi rival?** Si sabes su idea, puedes impedirla antes de que ocurra: es la **profilaxis**.\n\nNo es una receta que te dé la jugada, pero te dirige la mirada hacia lo importante. Vamos a practicar cada pregunta.',
      },
      { t: 'click', fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/N1PB1N2/PP3PPP/R1BQ1RK1 w - - 0 1', q: 'Pregunta 2: ¿cuál es la **peor pieza** de las blancas? Haz clic en ella.', answer: ['a3'], explain: 'El caballo de a3, en el borde, controla pocas casillas y no participa en el juego. Un plan natural es llevarlo a c2 y después a e3, o a b5.' },
      { t: 'click', fen: 'r1bq1rk1/pp2bppp/2n2n2/3p4/8/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 1', q: 'Pregunta 1: ¿cuál es la principal **debilidad** de las negras? Haz clic en ella.', answer: ['d5'], explain: 'El peón de d5 está aislado: no tiene peones vecinos que lo defiendan. Las blancas lo atacarán con piezas (Cd4, Ab3, Td1) y la casilla d4, delante de él, es ideal para un caballo blanco.' },
      { t: 'quiz', fen: 'r1b2rk1/ppp2ppp/3p4/4q3/4P1n1/2NP4/PPP2PPP/R1BQ1RK1 w - - 0 1', q: 'Pregunta 3: juegan blancas. ¿Qué quieren hacer las negras?', options: ['Dar mate con Dxh2#: la dama y el caballo apuntan a h2', 'Ganar el peón de b2', 'Cambiar damas'], answer: 0, explain: 'La dama en la diagonal e5-h2 y el caballo de g4 atacan h2, que solo defiende el rey. Si no reaccionas, Dxh2 es mate.' },
      { t: 'puzzle', fen: 'r1b2rk1/ppp2ppp/3p4/4q3/4P1n1/2NP4/PPP2PPP/R1BQ1RK1 w - - 0 1', solution: ['g2g3'], prompt: 'Ahora que sabes su idea, impídela con la mejor jugada.', explain: 'g3: el peón corta la diagonal de la dama y h2 queda a salvo. Otras ideas fallan: f4 permite Dd4+ y Cf2, y Af4 regala el alfil tras Dxf4.' },
      {
        t: 'text',
        md: '**Ideas clave**\n\n- Debilidades, peor pieza e idea del rival: en ese orden, en cualquier posición tranquila.\n- Mejorar tu peor pieza casi nunca es un error.\n- La profilaxis (impedir el plan del rival) es lo que más distingue a los jugadores fuertes de los de club.',
      },
    ],
  },
  {
    id: 'p5-3',
    step: 5,
    title: 'La estructura de peones',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Los peones no pueden retroceder: sus debilidades son **permanentes**. Por eso la estructura de peones decide muchos planes.\n\n- **Aislado**: no tiene peones propios en las columnas vecinas; nadie lo defiende con peones. Da actividad en el medio juego (columnas semiabiertas), pero suele ser débil en el final.\n- **Doblado**: dos peones en la misma columna; se estorban y no se defienden entre sí.\n- **Retrasado**: se ha quedado atrás respecto a sus vecinos y no puede avanzar sin ser capturado. La casilla de delante es un buen puesto para el rival.\n- **Pasado**: no tiene peones rivales delante ni en las columnas vecinas. Es una fuerza.\n- **Cadena**: peones en diagonal que se defienden entre sí. Se ataca por su **base**, el peón de atrás, que nadie defiende con un peón.\n\n> La casilla justo delante de un peón débil suele ser ideal para una pieza rival: allí ningún peón la puede expulsar.',
      },
      { t: 'click', fen: '4k3/pp3ppp/8/8/3P4/8/PP3PPP/4K3 w - - 0 1', q: '¿Qué peón blanco está **aislado**?', answer: ['d4'], explain: 'Las blancas no tienen peones en las columnas c ni e para defender el de d4.' },
      { t: 'click', fen: '4k3/5ppp/8/4p3/P3P3/8/5PPP/4K3 w - - 0 1', q: '¿Qué peón blanco es **pasado**?', answer: ['a4'], explain: 'No hay peones negros en las columnas a ni b que puedan pararlo.' },
      { t: 'click', fen: 'r1bq1rk1/1p2bppp/p1np1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2QK2R w KQ - 0 1', q: '¿Qué peón negro es **retrasado**?', answer: ['d6'], explain: 'El peón de d6 no puede avanzar a d5 sin perderse (lo controlan el peón de e4 y el caballo de c3) y no tiene un peón vecino detrás que lo apoye. Las blancas querrán un caballo en d5.' },
      { t: 'click', fen: 'rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/8/PPP2PPP/RNBQKBNR w KQkq - 0 4', q: 'Las blancas tienen una cadena de peones d4-e5. ¿Cuál es su **base**?', answer: ['d4'], explain: 'La base es d4: ningún peón blanco la defiende. Por eso las negras la atacan con ...c5 (y después ...Cc6, ...Db6).' },
      { t: 'quiz', q: 'Tienes un peón aislado en d4. ¿Cuándo es más peligroso para ti?', options: ['En el final, cuando quedan pocas piezas para crear juego', 'En la apertura', 'Nunca'], answer: 0, explain: 'En el medio juego el aislado da casillas y columnas para atacar; en el final solo queda como un peón débil que hay que defender.' },
    ],
  },
  {
    id: 'p5-4',
    step: 5,
    title: 'Piezas buenas, piezas malas',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Una pieza vale lo que hace. Dos ejemplos clásicos:\n\n- Un **alfil malo** está bloqueado por sus propios peones (colocados en casillas de su color). Defiende peones, pero apenas se mueve.\n- Un **caballo en un puesto avanzado** (una casilla protegida por un peón propio que ningún peón rival puede atacar) puede valer más que una torre.\n\nPlan sencillo para cualquier posición tranquila: **busca tu peor pieza y mejórala**. Y al revés: si puedes cambiar tu pieza mala por una buena del rival, hazlo.',
      },
      { t: 'board', fen: '2r3k1/pp3ppp/3p4/3Np3/4P3/8/PPP2PPP/3R2K1 w - - 0 1', circles: ['d5'], caption: 'El caballo de d5 está en un puesto avanzado: lo protege e4 y ningún peón negro puede expulsarlo.' },
      { t: 'click', fen: 'rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/8/PPP2PPP/RNBQKBNR w KQkq - 0 4', q: '¿Qué pieza negra es el «alfil malo» de esta estructura?', answer: ['c8'], explain: 'El alfil de c8 va por casillas blancas, y los peones negros de d5 y e6 están en casillas blancas: le tapan la diagonal. Es el problema típico de la Defensa Francesa.' },
      { t: 'quiz', q: 'Tus peones están en casillas blancas y tienes un alfil de casillas blancas. ¿Cómo es ese alfil?', options: ['Malo: sus propios peones lo bloquean', 'Bueno: protege a los peones', 'Da igual'], answer: 0, explain: 'Defiende peones, pero tiene poca movilidad. Suele interesar cambiarlo o poner los peones en el otro color.' },
    ],
  },
  {
    id: 'p5-5',
    step: 5,
    title: 'Columnas abiertas y la séptima',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Las torres necesitan **columnas abiertas** (sin peones) o semiabiertas (sin peones propios). En la apertura están encerradas; en el medio juego hay que buscarles una columna.\n\n- **Ocupa la columna abierta** antes que el rival. Si la disputáis, **dobla las torres** en ella.\n- Usa la columna para entrar en la **séptima fila** (la segunda del rival): allí atacan peones que no pueden retroceder y encierran al rey en la última fila.\n- Dos torres en séptima («los cerdos en séptima», como se dice en inglés) suelen ser decisivas.',
      },
      { t: 'board', fen: '6k1/pp1R1ppp/8/8/8/8/PP3PPP/6K1 w - - 0 1', arrows: [['d7', 'b7', 'red'], ['d7', 'f7', 'red']], caption: 'La torre en séptima ataca los peones y encierra al rey en la última fila.' },
      { t: 'quiz', q: 'Hay una sola columna abierta en el tablero. ¿Qué suele ser lo más importante?', options: ['Ocuparla con una torre (y doblar si hace falta) antes que el rival', 'Abrir otra columna', 'Llevar el rey a esa columna'], answer: 0, explain: 'Quien controla la única columna abierta suele acabar entrando en el campo rival.' },
      { t: 'lichess', theme: 'rookEndgame', min: 1000, max: 1350, count: 3, prompt: 'Activa la torre.' },
    ],
  },
  {
    id: 'p5-6',
    step: 5,
    title: 'Ataque al rey',
    minutes: 18,
    blocks: [
      {
        t: 'text',
        md: 'Un ataque al rey funciona cuando tienes **más piezas cerca de su rey que él defensores**. Señales para atacar:\n\n- El rival no ha enrocado, o ha movido los peones de su enroque.\n- Sus piezas están lejos de su rey (en el otro flanco).\n- Tienes espacio en ese flanco (un peón avanzado en e5 que quita la casilla f6 al caballo defensor).\n\nCon **enroques opuestos** (cada rey en un flanco), la partida es una carrera: avanza los peones contra su rey, porque no debilitas el tuyo.\n\nPatrón clásico: el **sacrificio en h7**, el «regalo griego»: Axh7+ seguido de Cg5+ y Dh5. Funciona cuando hay un alfil en d3, un caballo que llega a g5, la dama puede ir a h5 y ningún caballo negro defiende h7 desde f6.',
      },
      {
        t: 'demo',
        fen: 'r1bq1rk1/pp1n1ppp/2n1p3/2ppP3/1b1P4/2NB1N2/PPP2PPP/R1BQ1RK1 w - - 0 1',
        moves: ['d3h7', 'g8h7', 'f3g5', 'h7g8', 'd1h5', 'd8g5', 'c1g5'],
        notes: [
          'Axh7+: el regalo griego. El peón de e5 impide que un caballo negro vuelva a f6 para defender.',
          'Rxh7: lo mejor es aceptar. Si 1...Rh8, Cg5 es todavía más fuerte.',
          'Cg5+: el caballo entra con jaque y prepara la llegada de la dama.',
          'Rg8: la mejor. Si 3...Rg6, Dd3+ o Dg4 mantienen un ataque decisivo.',
          'Dh5: amenaza Dh7# y no hay defensa sencilla: si el caballo de d7 va a f6, el peón de e5 lo captura.',
          'Dxg5: las negras entregan la dama por el caballo para evitar el mate.',
          'Axg5: las blancas han ganado la dama por caballo y alfil, y el rey negro sigue expuesto.',
        ],
      },
      { t: 'lichess', theme: 'kingsideAttack', min: 900, max: 1350, count: 4, prompt: 'Ataca al rey.' },
      { t: 'lichess', theme: 'exposedKing', min: 900, max: 1500, count: 2, prompt: 'El rey rival está expuesto: castígalo.' },
    ],
  },
  {
    id: 'p5-8',
    step: 5,
    title: 'Cómo convertir una ventaja',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Se dice que lo más difícil del ajedrez es ganar una partida ganada. Cuando tengas ventaja (una pieza de más, un peón de más con buena posición), sigue estas reglas:\n\n1. **No tengas prisa.** Antes de atacar, comprueba que el rival no tenga contrajuego: amenazas a tu rey, peones pasados, jaques perpetuos.\n2. **Simplifica**: cambia piezas, sobre todo las que atacan o defienden bien. Con menos material, tu ventaja pesa más y el rival tiene menos recursos.\n3. **Activa todas tus piezas** antes del golpe final, incluido el rey en el final.\n4. **Profilaxis**: pregúntate en cada jugada qué quiere el rival (la tercera pregunta).\n5. **Principio de las dos debilidades**: si una sola debilidad no basta para ganar, crea otra en el otro flanco; el rival no podrá defender las dos a la vez.\n\n> Un error típico a tu nivel: ir ganando, relajarse, dejar una pieza colgando y perder. La comprobación de seguridad sirve justo cuando vas ganando.',
      },
      { t: 'quiz', q: 'Vas una pieza por delante y tu rival te ataca el rey con dama y caballo. ¿Qué es lo primero?', options: ['Defender y buscar cambiar sus piezas atacantes', 'Lanzar tu propio ataque al otro lado', 'Avanzar tus peones pasados'], answer: 0, explain: 'Con ventaja de material, el rival solo puede salvarse con un ataque. Quítaselo (cambios, defensa) y tu ventaja hará el resto.' },
      { t: 'quiz', q: 'Ganas un peón y quedan damas y torres. ¿Qué cambio te favorece normalmente?', options: ['Cambiar damas', 'Cambiar peones', 'Ninguno: mejor no cambiar'], answer: 0, explain: 'Sin damas, el contrajuego del rival contra tu rey desaparece y tu peón de más empieza a pesar.' },
      { t: 'lichess', theme: 'advantage', min: 900, max: 1300, count: 4, prompt: 'Tienes ventaja: encuentra la jugada que la consolida o la aumenta.' },
    ],
  },
  {
    id: 'p5-9',
    step: 5,
    title: 'Cómo defenderse',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Defender es una habilidad tan importante como atacar, y se entrena muy poco. Ideas para posiciones difíciles:\n\n- **No te rindas a la primera.** Muchas partidas «perdidas» se salvan porque el rival se relaja.\n- **Cambia las piezas atacantes** del rival, no las tuyas defensoras.\n- **Busca contrajuego**: una amenaza tuya obliga al rival a pensar en defender en vez de atacar.\n- **Recursos de tablas**: jaque perpetuo, ahogado, una fortaleza en la que el rival no puede entrar, finales tablíferos (alfiles de distinto color, peón de torre).\n- **Defiende con la mínima fuerza**: usa las piezas justas para parar la amenaza y deja el resto activas.\n- Si vas a perder material, elige **qué** pierdes: a veces devolver un peón o la calidad quita al rival la iniciativa.',
      },
      { t: 'lichess', theme: 'defensiveMove', min: 900, max: 1400, count: 4, prompt: 'Te atacan: encuentra la única defensa.' },
      { t: 'quiz', q: 'Estás perdido con una torre de menos, pero tu dama puede dar jaques al rey rival, que no tiene dónde esconderse. ¿Qué buscas?', options: ['El jaque perpetuo: tablas', 'Cambiar damas', 'Rendirte'], answer: 0, explain: 'Un jaque perpetuo convierte una partida perdida en tablas. Antes de rendirte, revisa siempre tus jaques.' },
    ],
  },
  {
    id: 'p5-ex',
    step: 5,
    exam: true,
    title: 'Examen del paso 5',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '**Examen del paso 5: Estrategia.** 10 problemas mezclados sobre lo que has visto en este paso, sin decirte de qué tema es cada uno (como en una partida).\n\nPara superarlo necesitas acertar al menos un **70 %** al primer intento, como en los tests de los libros de Yusupov. Si no llegas, repasa las lecciones del paso y vuelve a intentarlo: cada intento usa problemas distintos.\n\n> Antes de cada jugada: jaques, capturas y amenazas. Sin prisa.',
      },
      { t: 'lichess', theme: 'advantage', min: 1000, max: 1450, count: 3, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'defensiveMove', min: 1000, max: 1450, count: 3, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'kingsideAttack', min: 1000, max: 1450, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'exposedKing', min: 1000, max: 1450, count: 2, prompt: 'Encuentra la mejor jugada.' },
    ],
  },
]
