// Paso 3 · Táctica básica: los motivos que deciden la mayoría de partidas.

export default [
  {
    id: 'p3-1',
    step: 3,
    title: 'Ataque doble y horquilla',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Un **ataque doble** amenaza dos cosas a la vez: el rival solo puede salvar una. Cuando lo hace un caballo o un peón, se suele llamar **horquilla**.\n\nCualquier pieza puede hacer ataques dobles, pero cada una tiene su estilo:\n\n- **Caballo**: el rey de las horquillas, porque ataca en ocho direcciones que las demás piezas no ven venir. La más famosa ataca rey y dama a la vez («horquilla real»).\n- **Peón**: avanza y ataca dos piezas a sus lados. Muy eficaz, porque el peón vale poco.\n- **Dama**: con un jaque y un ataque a una pieza suelta, a la vez.\n- **Rey**: en los finales, también hace horquillas a piezas sin defensa.\n\nLas más letales incluyen un **jaque**, porque el rival está obligado a responder al rey y no tiene tiempo de salvar lo otro.\n\n> Cómo encontrarlas: mira las piezas valiosas del rival (rey, dama, torres) y las piezas sueltas. Si dos de ellas están a un salto de caballo de la misma casilla, busca cómo llevar tu caballo allí.',
      },
      { t: 'board', fen: 'r3k3/5ppp/8/1N6/8/8/5PPP/6K1 w - - 0 1', arrows: [['b5', 'c7', 'green'], ['c7', 'e8', 'red'], ['c7', 'a8', 'red']], caption: 'Desde c7, el caballo atacaría a la vez al rey de e8 y a la torre de a8. Es la casilla de la horquilla.' },
      { t: 'puzzle', fen: 'r3k3/5ppp/8/1N6/8/8/5PPP/6K1 w - - 0 1', solution: ['b5c7', 'e8d7', 'c7a8'], prompt: 'Juégala: horquilla de caballo.', explain: 'Cc7+ ataca al rey y a la torre. Tras mover el rey, Cxa8.' },
      { t: 'puzzle', fen: '4k3/pq3ppp/8/8/4N3/8/5PPP/6K1 w - - 0 1', solution: ['e4d6', 'e8d8', 'd6b7'], prompt: 'Las negras tienen una dama de más, pero su rey y su dama están mal colocados. Castígalo.', explain: 'Cd6+: el caballo ataca al rey de e8 y a la dama de b7 a la vez. Las negras mueven el rey y Cxb7 gana la dama.' },
      { t: 'puzzle', fen: '6k1/ppp2ppp/3b1n2/8/3PP3/5N2/5PPP/2B3K1 w - - 0 1', solution: ['e4e5'], prompt: 'Horquilla de peón: gana una pieza.', explain: 'e5: el peón, defendido por el de d4, ataca a la vez al alfil de d6 y al caballo de f6. Una de las dos piezas se pierde.' },
      { t: 'lichess', theme: 'fork', min: 600, max: 900, count: 4, prompt: 'Encuentra el ataque doble.' },
      { t: 'lichess', theme: 'fork', min: 900, max: 1200, count: 4, prompt: 'Un poco más difícil: el ataque doble.' },
      {
        t: 'text',
        md: '**Ideas clave**\n\n- Busca piezas sueltas y piezas valiosas a la misma distancia de una casilla.\n- Un jaque que además ataca otra cosa casi siempre gana material.\n- Defensa: no dejes tu rey y tu dama a un salto de caballo de una casilla que el rival pueda alcanzar.',
      },
    ],
  },
  {
    id: 'p3-2',
    step: 3,
    title: 'La clavada',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Una **clavada** inmoviliza una pieza porque, si se mueve, dejaría expuesta otra más valiosa detrás. Solo la hacen las piezas de largo alcance: alfiles, torres y damas.\n\n- **Clavada absoluta**: detrás está el rey; la pieza clavada **no se puede mover** legalmente.\n- **Clavada relativa**: detrás hay otra pieza valiosa (la dama, una torre); se puede mover, pero se pierde material.\n\nCómo se aprovecha una clavada:\n\n1. **Ataca la pieza clavada** con más piezas, sobre todo con peones: no puede escapar.\n2. **No cuentes con una pieza clavada para defender**: en realidad no defiende nada.\n3. Si te clavan a ti, piensa cómo **desclavar**: interponer otra pieza, mover la de detrás o atacar a la pieza que clava.',
      },
      { t: 'board', fen: '4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1', arrows: [['b5', 'e8', 'red']], caption: 'El alfil de b5 clava el caballo de c6 al rey: el caballo no puede moverse.' },
      { t: 'puzzle', fen: 'r1b1k2r/pppn2pp/8/1B2P3/3P4/8/PPP3PP/R4RK1 w - - 0 1', solution: ['e5e6', 'c7c6', 'e6d7'], prompt: 'El caballo de d7 está clavado al rey. Aprovéchalo.', explain: 'e6: el peón ataca al caballo clavado, que no puede moverse. Tras ...c6, exd7+ gana la pieza.' },
      { t: 'quiz', fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/1bB1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 5', q: 'El alfil de b4 clava el caballo de c3. ¿Qué tipo de clavada es?', options: ['Absoluta: detrás está el rey de e1', 'Relativa: detrás está la dama', 'No hay clavada'], answer: 0, explain: 'En la diagonal b4-c3-d2-e1 está el rey blanco: el caballo de c3 no puede moverse mientras siga ahí el alfil.' },
      { t: 'lichess', theme: 'pin', min: 700, max: 1100, count: 4, prompt: 'Aprovecha la clavada.' },
      { t: 'lichess', theme: 'pin', min: 1100, max: 1400, count: 3, prompt: 'Clavadas más difíciles.' },
    ],
  },
  {
    id: 'p3-3',
    step: 3,
    title: 'La enfilada',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'La **enfilada** (o pincho) es una clavada al revés: atacas una pieza valiosa que, al apartarse, deja otra detrás expuesta. Es típica con el **rey delante**: el jaque obliga a moverlo y cae la pieza que estaba detrás.\n\nPara verla, fíjate en piezas del rival alineadas en la misma fila, columna o diagonal, sobre todo si la de delante vale más.\n\n> En los finales con torres y damas, las enfiladas son muy frecuentes: antes de colocar tu rey y tu dama (o tu torre) en la misma línea, comprueba que el rival no pueda atacarlos a la vez.',
      },
      { t: 'puzzle', fen: '8/1q6/8/3k4/8/8/8/4KB2 w - - 0 1', solution: ['f1g2', 'd5c5', 'g2b7'], prompt: 'Gana la dama negra.', explain: 'Ag2+ ataca al rey; cuando se aparta de la diagonal, Axb7.' },
      { t: 'puzzle', fen: '8/3k3r/8/8/8/8/6PP/R5K1 w - - 0 1', solution: ['a1a7', 'd7e6', 'a7h7'], prompt: 'El rey y la torre negros están en la misma fila. ¿Lo ves?', explain: 'Ta7+: el rey tiene que salir de la séptima fila y la torre de h7 cae.' },
      { t: 'lichess', theme: 'skewer', min: 800, max: 1250, count: 5, prompt: 'Busca la enfilada.' },
    ],
  },
  {
    id: 'p3-4',
    step: 3,
    title: 'Ataque a la descubierta y jaque doble',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'En un **ataque a la descubierta** mueves una pieza y, al apartarse, **destapa** el ataque de otra que estaba detrás (un alfil, una torre o la dama). Las dos piezas atacan a la vez: la que se mueve puede capturar o amenazar algo, y la de atrás también.\n\nSi la de atrás da jaque, es un **jaque a la descubierta**: la pieza que se mueve puede ir a cualquier sitio, incluso a una casilla atacada, porque el rival tiene que ocuparse primero de su rey.\n\nY si las dos dan jaque a la vez, es un **jaque doble**: la única defensa es **mover el rey**, porque no se pueden tapar ni capturar dos jaques a la vez. Es la jugada más forzante del ajedrez.\n\n> Señal de alarma: tu rey (o tu dama) en la misma línea que una pieza de largo alcance del rival, con solo una pieza en medio.',
      },
      {
        t: 'text',
        md: 'Una de las combinaciones más bonitas de la historia usa un jaque doble. **Réti contra Tartakower, Viena 1910**: las negras acaban de capturar un peón con su caballo en e4, dejando su rey en el centro. Las blancas tienen su torre en la columna d y su alfil en d2. Encuentra un mate en tres que empieza con un sacrificio de dama.',
      },
      { t: 'puzzle', fen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9', solution: ['d3d8', 'e8d8', 'd2g5', 'd8c7', 'g5d8'], prompt: 'Juegan blancas: mate en tres.', explain: '9.Dd8+!! Rxd8 10.Ag5++ (jaque doble: el alfil y la torre de d1) Rc7 11.Ad8#. Si 10...Re8, 11.Td8#.' },
      { t: 'lichess', theme: 'discoveredAttack', min: 800, max: 1250, count: 5, prompt: 'Destapa un ataque.' },
      { t: 'lichess', theme: 'doubleCheck', min: 900, max: 1500, count: 2, prompt: 'Busca el jaque doble.' },
    ],
  },
  {
    id: 'p3-5',
    step: 3,
    title: 'Eliminar al defensor',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Si una pieza o una casilla está defendida por **una sola pieza**, esa pieza es un punto débil: **captúrala o desvíala** y lo que protegía quedará indefenso.\n\n- **Eliminar al defensor**: lo capturas, aunque te cueste material, porque después ganas más.\n- **Desviación**: lo obligas a moverse (con un jaque o una amenaza) a otra casilla.\n- **Sobrecarga**: una pieza que defiende dos cosas a la vez no puede cumplir las dos tareas. Ataca una y caerá la otra.\n\n> Pregunta útil: ¿qué piezas del rival tienen un único defensor? ¿Puedo atacar a ese defensor?',
      },
      { t: 'board', fen: 'r5k1/pp1p1ppp/2n5/1B2b3/8/6P1/PPP2P1P/1N2R1K1 w - - 0 1', arrows: [['e1', 'e5', 'green'], ['c6', 'e5', 'red'], ['b5', 'c6', 'green']], caption: 'El alfil de e5 está atacado por la torre y defendido solo por el caballo de c6. Y el caballo está atacado por tu alfil…' },
      { t: 'puzzle', fen: 'r5k1/pp1p1ppp/2n5/1B2b3/8/6P1/PPP2P1P/1N2R1K1 w - - 0 1', solution: ['b5c6'], prompt: 'Gana material eliminando al defensor.', explain: 'Axc6: si las negras recapturan (dxc6 o bxc6), Txe5 gana el alfil, que se ha quedado sin defensa. Si el alfil se escapa (Axb2), te quedas con un caballo de ventaja.' },
      { t: 'lichess', theme: 'capturingDefender', min: 900, max: 1350, count: 4, prompt: 'Elimina al defensor.' },
      { t: 'lichess', theme: 'deflection', min: 900, max: 1300, count: 3, prompt: 'Desvía la pieza que defiende.' },
    ],
  },
  {
    id: 'p3-6',
    step: 3,
    title: 'Mate en dos',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'En un mate en dos, la primera jugada suele ser **forzante**: un jaque, una captura o una amenaza tan fuerte que el rival no tiene buenas respuestas. A menudo es un **sacrificio** que obliga al rival a capturar y le deja sin defensa.\n\nMétodo (el mismo que usarás toda tu vida):\n\n1. Revisa **todos los jaques**, también los que parecen absurdos (sacrificios de dama incluidos).\n2. Después, las capturas y las amenazas.\n3. Para cada candidata, mira **todas** las respuestas del rival, no solo la que te conviene.\n4. Si alguna respuesta evita el mate, esa candidata no vale: prueba otra.',
      },
      { t: 'puzzle', fen: '5r1k/6pp/7N/3Q4/8/8/6PP/6K1 w - - 0 1', solution: ['d5g8', 'f8g8', 'h6f7'], prompt: 'Mate en dos (un clásico: el «mate de Philidor»).', explain: 'Dg8+!! Txg8 (el rey no puede capturar: el caballo defiende g8) y Cf7#: el rey queda ahogado por sus propias piezas. Es el mate de la coz.' },
      { t: 'lichess', theme: 'mateIn2', min: 700, max: 1000, count: 4, prompt: 'Mate en dos.' },
      { t: 'lichess', theme: 'mateIn2', min: 1000, max: 1300, count: 3, prompt: 'Mate en dos, más difícil.' },
    ],
  },
  {
    id: 'p3-7',
    step: 3,
    title: 'Patrones de mate',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Ya conoces los mates básicos en una jugada. Ahora vamos a verlos dentro de partidas reales, donde hay que **preparar** el patrón con una o dos jugadas: un sacrificio que abre el camino, un jaque que encierra al rey…\n\nRepasa los nombres antes de empezar:\n\n- **Mate de la coz**: un caballo contra un rey encerrado por sus propias piezas, muchas veces tras un sacrificio de dama.\n- **Mate de Anastasia**: caballo y torre (o dama) contra el rey en el borde.\n- **Mate árabe**: torre y caballo en la esquina.\n- **Mate del gancho**: torre protegida por un caballo, que a su vez está protegido por un peón.\n- **Mate de la cola de milano**: la dama se coloca pegada al rey en diagonal, protegida, y las piezas del propio rey le tapan las dos casillas de huida.\n- **Mate del pasillo**: por la última fila.\n\n> Truco de entrenamiento: después de resolver cada problema, nombra el patrón en voz alta. Ponerle nombre ayuda a reconocerlo la próxima vez.',
      },
      { t: 'lichess', theme: 'smotheredMate', min: 600, max: 1400, count: 3, prompt: 'Mate de la coz.' },
      { t: 'lichess', theme: 'anastasiaMate', min: 600, max: 1500, count: 2, prompt: 'Mate de Anastasia.' },
      { t: 'lichess', theme: 'arabianMate', min: 600, max: 1500, count: 2, prompt: 'Mate árabe.' },
      { t: 'lichess', theme: 'hookMate', min: 600, max: 1500, count: 2, prompt: 'Mate del gancho.' },
      { t: 'lichess', theme: 'dovetailMate', min: 600, max: 1600, count: 2, prompt: 'Mate de la cola de milano.' },
      { t: 'lichess', theme: 'backRankMate', min: 900, max: 1300, count: 3, prompt: 'Mate del pasillo, con preparación.' },
    ],
  },
  {
    id: 'p3-8',
    step: 3,
    title: 'Piezas atrapadas',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'A veces no hace falta una combinación: basta con que una pieza rival **no tenga casillas de escape**. Entonces la atacas y la ganas.\n\nLos casos típicos:\n\n- **El alfil que captura en a7 (o h7)**: tras comerse un peón, un avance como ...b6 le cierra la salida.\n- **El caballo en el borde**: en a8, h8 o h1 tiene muy pocas casillas y puede quedar encerrado.\n- **La dama que caza peones**: el famoso «peón envenenado» de b2 (o b7). La dama entra a comer y luego no puede salir.\n- **La torre en el rincón** sin salida, rodeada de sus propias piezas.\n\n> Antes de entrar con una pieza en territorio enemigo para ganar un peón, pregúntate: ¿por dónde voy a salir?',
      },
      { t: 'board', fen: '2r3k1/B1p2ppp/1p6/8/8/8/5PPP/6K1 b - - 0 1', arrows: [['a7', 'b8', 'red'], ['c8', 'a8', 'green']], caption: 'El alfil blanco ha comido en a7 y el peón de b6, defendido por el de c7, le cierra la diagonal. Su única salida, b8, la controla la torre. Con ...Ta8 las negras lo ganan.' },
      { t: 'quiz', fen: '2r3k1/B1p2ppp/1p6/8/8/8/5PPP/6K1 b - - 0 1', q: 'Juegan negras. ¿Cómo ganan el alfil de a7?', options: ['Ta8: lo atacan y no tiene escapatoria', 'Rf8, para acercar el rey', 'Tb8, para cerrarle la salida'], answer: 0, explain: 'Ta8 ataca al alfil. b8 sigue controlada por la torre y, si captura en b6, el peón de c7 recaptura: el alfil cae. Tb8 sería un error: el alfil la captura.' },
      { t: 'lichess', theme: 'trappedPiece', min: 800, max: 1300, count: 4, prompt: 'Encierra y gana una pieza.' },
    ],
  },
  {
    id: 'p3-ex',
    step: 3,
    exam: true,
    title: 'Examen del paso 3',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '**Examen del paso 3: Táctica básica.** 10 problemas mezclados sobre lo que has visto en este paso, sin decirte de qué tema es cada uno (como en una partida).\n\nPara superarlo necesitas acertar al menos un **70 %** al primer intento, como en los tests de los libros de Yusupov. Si no llegas, repasa las lecciones del paso y vuelve a intentarlo: cada intento usa problemas distintos.\n\n> Antes de cada jugada: jaques, capturas y amenazas. Sin prisa.',
      },
      { t: 'lichess', theme: 'fork', min: 900, max: 1300, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'pin', min: 900, max: 1300, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'skewer', min: 900, max: 1300, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'discoveredAttack', min: 900, max: 1300, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'mateIn2', min: 900, max: 1300, count: 2, prompt: 'Encuentra la mejor jugada.' },
    ],
  },
]
