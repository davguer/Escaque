// Paso 6 · Táctica avanzada, cálculo y visualización.
// Varios ejemplos proceden de la base de problemas de Lichess (dominio público, CC0);
// todos se han comprobado con Stockfish (tests/validate-lessons.mjs).

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export default [
  {
    id: 'p6-1',
    step: 6,
    title: 'Desviación, atracción y sobrecarga',
    minutes: 18,
    blocks: [
      {
        t: 'text',
        md: 'Tres ideas muy relacionadas que aparecen en muchísimas combinaciones:\n\n- **Sobrecarga**: una pieza tiene dos tareas a la vez (defender dos piezas, o una pieza y una casilla de mate). No puede cumplir las dos.\n- **Desviación**: obligas a una pieza rival, con un jaque, una captura o un sacrificio, a abandonar la casilla, la columna o la diagonal que defendía.\n- **Atracción**: obligas a una pieza rival, casi siempre el rey, a ir a una casilla concreta donde sufrirá un golpe: un mate, una horquilla, una clavada.\n\nCómo encontrarlas: pregúntate **qué defiende cada pieza rival**. Si una sola pieza sostiene toda la posición, busca la forma de obligarla a moverse.',
      },
      { t: 'click', fen: '5r1k/2q3pp/3b4/1p6/1PpPQ3/2P5/6PP/B4RK1 b - - 0 26', orientation: 'b', q: 'Juegan negras. Tu torre de f8 ataca la torre blanca de f1. ¿Qué pieza blanca es su **único defensor**? Haz clic en ella.', answer: ['g1'], explain: 'El rey de g1 es el único que defiende la torre de f1. Si consigues que se mueva, la torre cae… y con ella, algo más.' },
      { t: 'puzzle', fen: '5r1k/2q3pp/3b4/1p6/1PpPQ3/2P5/6PP/B4RK1 b - - 0 26', solution: ['d6h2', 'g1h1', 'f8f1'], prompt: 'Desvía al defensor: mate en dos.', explain: 'Axh2+: el alfil está protegido por la dama de c7, así que el rey no puede capturarlo y tiene que ir a h1. La torre de f1 se queda sin defensa y Txf1 es mate.' },
      { t: 'puzzle', fen: '2kr2R1/ppp5/7p/2b5/2B1Pp2/P4P1P/1P1p3P/7K w - - 0 35', solution: ['c4e6', 'c8b8', 'g8d8'], prompt: 'Las negras amenazan coronar en d1 con jaque: solo sirven jugadas forzantes. Mate en dos.', explain: 'Ae6+: el rey es el único defensor de la torre de d8 y el jaque lo obliga a apartarse a b8 (la torre no puede tapar en d7 porque está clavada por la de g8). Txd8 es mate.' },
      { t: 'puzzle', fen: '7k/pR4pp/1b6/2P5/8/P1P5/1P4PP/1q3QK1 b - - 0 31', solution: ['b6c5', 'g1h1', 'b1f1'], prompt: 'Juegan negras: mate en dos.', explain: 'Axc5+: la dama blanca está clavada por la tuya y no puede tapar en f2, así que el rey tiene que ir a h1. Al apartarse deja la dama de f1 sin defensa: Dxf1#.' },
      { t: 'puzzle', fen: '5k1r/8/5qp1/1Qp2p2/3b1P2/PP6/3P2PP/4RR1K b - - 0 30', solution: ['h8h2', 'h1h2', 'f6h4'], prompt: 'Juegan negras: atrae al rey. Mate en dos.', explain: 'Txh2+: el rey está obligado a capturar (g1 lo controla el alfil de d4). Ya en h2, Dh4 es mate: el alfil sigue cubriendo g1 y la dama controla g3 y h3.' },
      { t: 'puzzle', fen: '1R6/5p1k/p2QpPp1/8/6qr/2P4P/7K/8 w - - 2 34', solution: ['b8h8', 'h7h8', 'd6f8', 'h8h7', 'f8g7'], prompt: 'Las negras amenazan Txh3+: actúa con jaques. Mate en tres.', explain: 'Th8+: el rey tiene que capturar (g7 lo controla el peón de f6). Después, Df8+ obliga a Rh7 y Dg7 es mate, protegida por el peón de f6. La torre se sacrificó para atraer al rey a h8.' },
      { t: 'lichess', theme: 'deflection', min: 1000, max: 1400, count: 3, prompt: 'Desvía al defensor.' },
      { t: 'lichess', theme: 'attraction', min: 1000, max: 1450, count: 3, prompt: 'Atrae a la pieza rival a una casilla mala.' },
    ],
  },
  {
    id: 'p6-2',
    step: 6,
    title: 'Jugadas intermedias',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Una **jugada intermedia** (en alemán, *Zwischenzug*) es una jugada inesperada que se intercala antes de la respuesta que parecía obligada. Suele ser un jaque, una captura o una amenaza fuerte que el rival tiene que atender.\n\nDónde aparecen:\n\n- **Antes de recapturar**: el rival captura y tú, en vez de recuperar la pieza enseguida, das antes un jaque que gana algo más.\n- **Cuando te atacan una pieza**: en vez de retirarla sin más, la retiras con jaque o haces una amenaza mayor.\n- **En los cálculos**: una línea que parecía forzada deja de serlo porque alguien tiene una intermedia. Es una de las causas más frecuentes de errores de cálculo.\n\n> Antes de hacer una jugada «obligada», pregúntate: ¿tengo un jaque o una captura más fuerte primero? ¿Y mi rival?',
      },
      { t: 'puzzle', fen: 'r2b2k1/5p1p/6p1/8/B7/8/P5PP/3R2K1 b - - 0 25', solution: ['d8b6', 'g1h1', 'a8a4'], prompt: 'Juegan negras. El alfil de a4 está indefenso, pero tu alfil de d8 también está atacado.', explain: 'Ab6+: el alfil se pone a salvo con jaque (la jugada intermedia) y después Txa4 gana la pieza. Si capturas primero (Txa4), Txd8+ y recuperan la pieza: material igualado.' },
      { t: 'puzzle', fen: '1k6/1p3p2/4p3/4n3/3B4/3P4/6KP/5r2 w - - 0 35', solution: ['d4e5', 'b8c8', 'g2f1'], prompt: 'Juegan blancas. La torre negra de f1 está colgando… ¿la capturas ya?', explain: 'Axe5+: primero capturas el caballo con jaque y después Rxf1. Si tomas la torre enseguida, el caballo escapa capturando en d3 y la ventaja es mucho menor.' },
      { t: 'quiz', q: 'Tu rival te captura un caballo y lo natural es recapturar. ¿Qué compruebas antes?', options: ['Si tengo un jaque o una captura más fuerte primero', 'Nada: recapturar es obligatorio', 'Si puedo enrocar'], answer: 0, explain: 'La recaptura casi siempre seguirá ahí después. Si antes tienes una jugada con amenaza (un jaque, una captura), puede que ganes algo más.' },
      { t: 'lichess', theme: 'intermezzo', min: 1000, max: 1450, count: 4, prompt: 'No te precipites: ¿hay algo mejor primero?' },
    ],
  },
  {
    id: 'p6-3',
    step: 6,
    title: 'Jugadas tranquilas y zugzwang',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Cuando buscamos una combinación, miramos primero las jugadas forzantes. Pero a veces la jugada ganadora es **tranquila**: no da jaque ni captura, pero crea una amenaza que el rival no puede parar, o le quita su única defensa.\n\nSon difíciles de ver precisamente porque no son forzantes. Una pista: si los jaques y las capturas no funcionan pero el rey rival está casi atrapado, busca una jugada que **prepare** el mate (acercar una pieza, quitar una casilla de escape) y comprueba si el rival tiene defensa.',
      },
      { t: 'puzzle', fen: 'r4rk1/pp3p1p/1n3Bp1/q7/8/2P5/PP1Q1PPP/6K1 w - - 0 1', solution: ['d2h6', 'b6d7', 'h6g7'], prompt: 'Tienes mucho menos material, pero el rey negro está casi atrapado. Mate en dos.', explain: 'Dh6: no es jaque ni captura, pero amenaza Dg7#, y las negras no pueden defender g7 ni capturar el alfil de f6. Sea cual sea su respuesta, Dg7 es mate.' },
      {
        t: 'text',
        md: '**Zugzwang** (en alemán, «obligación de mover») es la situación en la que cualquier jugada empeora tu posición: estarías mejor si pudieras pasar el turno.\n\nEn el medio juego casi nunca ocurre, porque siempre hay alguna jugada útil. En los **finales**, en cambio, es un arma fundamental: la oposición de los reyes que viste en el paso 4 es un zugzwang. Cuando quedan pocas piezas, pregúntate: «¿y si le tocara mover a mi rival en esta posición?».',
      },
      { t: 'quiz', fen: '8/8/8/3Kp3/4Pk2/8/8/8 w - - 0 1', q: 'Zugzwang mutuo: a quien le toque mover pierde su peón. Aquí juegan blancas. ¿Qué ocurre?', options: ['El rey blanco tiene que apartarse, pierde el peón de e4 y las negras ganan', 'Las blancas ganan el peón de e5', 'Tablas: nadie puede progresar'], answer: 0, explain: 'Cada rey defiende su peón y ataca el contrario. El que mueve tiene que dejar de defender su peón. A esta posición de zugzwang mutuo se la llama *trébuchet*.' },
      { t: 'puzzle', fen: '8/8/p2k3p/1p3p1P/1P3P2/P2K4/8/8 w - - 2 43', solution: ['d3d4', 'd6e6', 'd4c5'], prompt: 'Final de peones: aprovecha el zugzwang.', explain: 'Rd4: oposición, y juegan negras. Su rey tiene que ceder el paso: si va hacia e6, el rey blanco entra por c5; si va hacia c6, entra por e5 y gana el peón de f5. Cualquier otra jugada blanca solo hace tablas.' },
      { t: 'puzzle', fen: '8/8/8/8/5p2/5b2/4BP2/4K1k1 b - - 21 86', solution: ['f3e2', 'e1e2', 'g1g2'], prompt: 'Juegan negras: convierte el final con un zugzwang.', explain: 'Axe2: cambias alfiles para ir a un final de peones. Tras Rxe2, Rg2: el rey blanco tiene que moverse, ya no puede sostener el peón de f2 y el rey negro lo gana. Con el peón de f4, el final está ganado.' },
      { t: 'lichess', theme: 'quietMove', min: 900, max: 1400, count: 3, prompt: 'La jugada clave no es forzante.' },
      { t: 'lichess', theme: 'zugzwang', min: 900, max: 1450, count: 2, prompt: 'Pon al rival en zugzwang.' },
    ],
  },
  {
    id: 'p6-4',
    step: 6,
    title: 'Sacrificios',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Un sacrificio entrega material a cambio de algo más valioso. Hay varios tipos:\n\n- **Por mate**: entregas material porque al final hay mate. Se calcula hasta el final.\n- **Para ganar material**: das una pieza para recuperar más, por ejemplo para preparar una horquilla.\n- **De ataque o posicional**: entregas material a cambio de ventajas que no se pueden calcular del todo (un rey expuesto, más desarrollo, un peón pasado). Exige valorar bien la compensación.\n- **De calidad**: entregas una torre por una pieza menor para eliminar una pieza clave del rival o ganar casillas.\n\nConsejo práctico: a tu nivel, sacrifica cuando puedas **calcularlo** hasta una posición claramente buena. Si no puedes, cuenta atacantes y defensores cerca del rey: si atacas con más piezas de las que defienden, el sacrificio tiene buenas opciones.',
      },
      { t: 'puzzle', fen: '4r1k1/5p1p/1p6/8/4q3/8/Q4PPP/1R4K1 b - - 0 29', solution: ['e4e1', 'b1e1', 'e8e1'], prompt: 'Juegan negras: mate en dos.', explain: 'De1+: la dama se entrega para atraer a la torre a e1, y Txe1 es mate en la última fila: los peones blancos encierran a su propio rey.' },
      { t: 'puzzle', fen: '3Q1Q2/7k/6p1/7p/7r/6qP/6P1/6RK b - - 0 50', solution: ['h4h3', 'g2h3', 'g3h3'], prompt: 'Las blancas amenazan mate, pero mueves tú: mate en dos.', explain: 'Txh3+: la torre se sacrifica para abrir la columna h. Tras gxh3, Dxh3 es mate: la dama controla g2 y la torre blanca de g1 le quita la otra casilla a su rey.' },
      { t: 'puzzle', fen: '8/7r/1p6/p1p1k2N/P3n2R/2P5/1KP5/8 w - - 0 49', solution: ['h4e4', 'e5e4', 'h5f6', 'e4e5', 'f6h7'], prompt: 'Juegan blancas: sacrifica para crear una horquilla.', explain: 'Txe4+: si el rey no captura, simplemente has ganado un caballo. Si captura (Rxe4), lo has atraído a la casilla de la horquilla: Cf6+ ataca rey y torre, y tras Cxh7 te quedas con una pieza de más.' },
      { t: 'puzzle', fen: '5r1k/p2P2p1/4Pq1p/Q7/8/8/5PPP/4R1K1 b - - 1 31', solution: ['f6f2', 'g1h1', 'f2f1', 'e1f1', 'f8f1'], prompt: 'Las blancas amenazan coronar: mate en tres.', explain: 'Dxf2+ (el rey solo puede ir a h1) y Df1+: la dama se sacrifica para desviar la torre de e1. Tras Txf1, Txf1 es mate en la última fila.' },
      { t: 'lichess', theme: 'sacrifice', min: 1000, max: 1450, count: 4, prompt: 'Sacrifica con razón.' },
    ],
  },
  {
    id: 'p6-7',
    step: 6,
    title: 'Interferencia, despeje y rayos X',
    minutes: 14,
    blocks: [
      {
        t: 'text',
        md: 'Tres recursos tácticos menos conocidos, pero muy elegantes:\n\n- **Interferencia**: colocas una pieza en la línea entre una pieza rival y lo que esta defiende. La defensa queda cortada.\n- **Despeje**: apartas una pieza propia, mejor con jaque o amenaza, para dejar libre una casilla, una columna o una diagonal a otra pieza tuya.\n- **Rayos X**: una pieza actúa a través de otra. Por ejemplo, una torre «defiende» una casilla aunque haya una pieza rival en medio, porque esa pieza se apartará al capturar.',
      },
      { t: 'puzzle', fen: '2r1n3/4P1kp/6p1/3R4/8/P7/KP5P/8 w - - 1 37', solution: ['d5d8', 'c8c7', 'd8e8'], prompt: 'Juegan blancas. El caballo de e8 frena tu peón y lo defiende la torre de c8.', explain: 'Td8: la torre se interpone entre la torre negra y el caballo (interferencia). Si Txd8, exd8=D. Las negras salvan su torre, pero Txe8 gana el caballo.' },
      { t: 'puzzle', fen: '5r2/p6k/8/3N1pqn/8/5P2/1Q4PP/3R2RK b - - 0 42', solution: ['h5g3', 'h2g3', 'g5h5'], prompt: 'Juegan negras: tu caballo estorba a tu dama. Mate en dos.', explain: 'Cg3+: el caballo deja libre h5 con jaque (despeje). Tras hxg3, forzado, la columna h queda abierta y Dh5 es mate.' },
      { t: 'puzzle', fen: 'R2r2k1/5ppp/8/8/1p2Q2P/5K2/3q1PP1/8 w - - 0 31', solution: ['e4e8', 'd8e8', 'a8e8'], prompt: 'Juegan blancas: mate en dos.', explain: 'De8+: la dama se entrega en e8 porque la torre de a8 «ve» esa casilla a través de la torre negra (rayos X). Tras Txe8, Txe8#.' },
      { t: 'puzzle', fen: '5rk1/1Q3Rp1/4p2p/p3P3/2q5/8/P5PP/5R1K b - - 0 29', solution: ['c4f1', 'f7f1', 'f8f1'], prompt: 'Juegan negras: mate en dos.', explain: 'Dxf1+: tu torre de f8 ve f1 a través de la torre blanca de f7 (rayos X). Tras Txf1, Txf1#.' },
      { t: 'lichess', theme: 'interference', min: 1000, max: 1450, count: 2, prompt: 'Corta la defensa (interferencia).' },
      { t: 'lichess', theme: 'clearance', min: 1000, max: 1450, count: 2, prompt: 'Despeja el camino.' },
      { t: 'lichess', theme: 'xRayAttack', min: 1000, max: 1450, count: 2, prompt: 'Rayos X.' },
    ],
  },
  {
    id: 'p6-5',
    step: 6,
    title: 'Mate en tres',
    minutes: 14,
    blocks: [
      {
        t: 'text',
        md: 'Mismo método que en el mate en dos, pero con más disciplina:\n\n1. Empieza por las jugadas más forzantes: jaques (sobre todo los que dejan al rey con una sola casilla), después capturas y amenazas de mate.\n2. Para cada candidata, mira **todas** las respuestas del rival, no solo la que te conviene.\n3. Fíjate en las **casillas de escape** del rey: muchos mates en tres consisten en quitárselas una a una.\n4. No te des por satisfecho hasta ver el mate en cada rama.\n\nUn patrón muy frecuente: **un jaque que empuja al rey a la última fila, otro que elimina o desvía al último defensor, y mate**.',
      },
      { t: 'puzzle', fen: '6k1/pR1r1ppp/1n6/8/6PP/1P2K3/8/8 w - - 1 35', solution: ['b7b8', 'b6c8', 'b8c8', 'd7d8', 'c8d8'], prompt: 'Juegan blancas: mate en tres.', explain: 'Tb8+ obliga a tapar con el caballo (Cc8); Txc8+ obliga a tapar con la torre (Td8) y Txd8 es mate: los propios peones negros encierran a su rey.' },
      { t: 'puzzle', fen: '8/5ppk/3p4/4qP2/1R3R2/7P/3p2P1/7K w - - 0 40', solution: ['f4h4', 'h7g8', 'b4b8', 'e5e8', 'b8e8'], prompt: 'Las negras amenazan coronar en d1. Mate en tres.', explain: 'Th4+ obliga al rey a ir a g8 (g6 lo controla el peón de f5). Tb8+ obliga a la dama a tapar en e8 y Txe8 es mate. Dos torres: una empuja al rey, la otra remata.' },
      { t: 'puzzle', fen: '6k1/2N2pp1/8/1R5p/8/5r2/PP3nRP/6K1 b - - 1 37', solution: ['f2h3', 'g1h1', 'f3f1', 'g2g1', 'f1g1'], prompt: 'Juegan negras: mate en tres.', explain: 'Ch3+ obliga a Rh1 (f1 lo controla tu torre). Tf1+ obliga a tapar con la torre de g2, y Txg1 es mate: el caballo de h3 protege tu torre y la torre controla g2.' },
      { t: 'lichess', theme: 'mateIn3', min: 1000, max: 1450, count: 4, prompt: 'Mate en tres.' },
    ],
  },
  {
    id: 'p6-6',
    step: 6,
    title: 'Cálculo de variantes',
    minutes: 18,
    blocks: [
      {
        t: 'text',
        md: 'Calcular es ver las posiciones futuras sin mover las piezas. Se entrena como cualquier otra habilidad. Las pautas que recomiendan Kotov y los entrenadores modernos:\n\n1. **Lista de candidatas antes de calcular**: así no te quedas atrapado en la primera idea.\n2. **Cada rama, una vez y hasta el final**: calcula hasta una posición tranquila (sin capturas ni jaques pendientes) y no vuelvas a la misma rama dando vueltas.\n3. **La mejor respuesta del rival**: en cada rama busca lo que más te molestaría a ti, no lo que te conviene. Empieza por sus jugadas forzantes.\n4. **Evalúa al final** de cada rama: material, seguridad de los reyes, actividad, debilidades.\n5. **Eliminación**: si todas las candidatas menos una pierden con claridad, la que queda es la jugada, aunque no puedas calcularla hasta el final.\n6. **Comprobación final** antes de mover: tu última barrera contra los errores.\n\n> Para entrenar: resuelve problemas algo más difíciles de lo habitual sin mover las piezas, decide la solución completa (con las respuestas del rival) y solo entonces juega la primera jugada.',
      },
      { t: 'quiz', q: '¿Cuándo dejas de calcular una variante?', options: ['Cuando llego a una posición tranquila que puedo evaluar', 'Cuando la línea me gusta', 'Siempre después de diez jugadas'], answer: 0, explain: 'Si paras con capturas o jaques pendientes, la evaluación no sirve: puede haber una intermedia o una recaptura que lo cambie todo.' },
      { t: 'candidates', from: { theme: 'long', min: 1000, max: 1400 }, prompt: 'Antes de calcular nada, escribe tres candidatas.' },
      { t: 'lichess', theme: 'long', min: 1000, max: 1450, count: 3, prompt: 'Calcula la línea completa antes de mover.' },
      { t: 'lichess', theme: 'veryLong', min: 1100, max: 1600, count: 3, prompt: 'Combinación larga: visualiza hasta el final.' },
    ],
  },
  {
    id: 'p6-8',
    step: 6,
    title: 'Visualización',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Visualizar es «ver» el tablero en tu cabeza: dónde estarán las piezas dentro de unas jugadas. Es la base del cálculo: si la posición se te desdibuja a la tercera jugada, no puedes calcular más allá.\n\nCómo se entrena:\n\n- **Coordenadas y colores**: saber sin mirar de qué color es una casilla o qué casillas controla una pieza.\n- **Seguir jugadas sin tablero**: lee unas jugadas, represéntalas mentalmente y después compruébalo.\n- **Resolver sin mover piezas**: en los problemas de la app, decide la línea entera antes de tocar una pieza.\n- **Ajedrez a ciegas, poco a poco**: empieza con posiciones de muy pocas piezas.\n\nVamos a probar.',
      },
      { t: 'quiz', q: 'Sin mirar ningún tablero: ¿de qué color es la casilla **f5**?', options: ['Clara', 'Oscura'], answer: 0, explain: 'Truco: a1 es oscura. Suma la columna (a = 1 … h = 8) y la fila: si sale par, la casilla es oscura; si sale impar, clara. f5 → 6 + 5 = 11, impar: clara.' },
      { t: 'quiz', q: '¿Y la casilla **c7**?', options: ['Clara', 'Oscura'], answer: 1, explain: 'c7 → 3 + 7 = 10, par: oscura.' },
      { t: 'quiz', fen: '8/8/8/8/8/8/8/N7 w - - 0 1', q: '¿Cuántos saltos necesita como mínimo un caballo para ir de **a1** a **h8**?', options: ['4', '5', '6'], answer: 2, explain: 'De una esquina a la opuesta hacen falta 6 saltos.', reveal: { fen: '7N/8/8/8/8/8/8/8 w - - 0 1', arrows: [['a1', 'b3', 'blue'], ['b3', 'c5', 'blue'], ['c5', 'd7', 'blue'], ['d7', 'f8', 'blue'], ['f8', 'g6', 'blue'], ['g6', 'h8', 'blue']], caption: 'Una ruta posible: a1-b3-c5-d7-f8-g6-h8.' } },
      { t: 'quiz', fen: START, q: 'Desde la posición inicial, imagina: **1.e4 e5 2.Dh5 Cc6 3.Ac4 Cf6??** ¿Qué juegan ahora las blancas?', options: ['Dxf7#', 'Dxe5+', 'Ab5'], answer: 0, explain: 'Dxf7 es mate: la dama, protegida por el alfil de c4, da jaque y el rey no tiene casillas. Es el mate del pastor.', reveal: { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', arrows: [['h5', 'f7', 'red'], ['c4', 'f7', 'yellow']], caption: 'La posición que tenías que imaginar.' } },
      { t: 'quiz', fen: 'r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6', q: 'Las blancas acaban de jugar 6.Cxd5?, pensando que el caballo de f6 está clavado. Calcula sin mover piezas: **6...Cxd5! 7.Axd8 Ab4+ 8.Dd2 Axd2+ 9.Rxd2 Rxd8**. ¿Cómo queda el material?', options: ['Las negras ganan una pieza a cambio de un peón', 'Material igualado', 'Las blancas ganan la dama'], answer: 0, explain: '6...Cxd5 rompe la clavada: si 7.Axd8, el jaque Ab4+ recupera la dama y las negras se quedan con una pieza de más. Es la llamada «trampa del elefante» del Gambito de Dama.', reveal: { fen: 'r1bk3r/pppn1ppp/8/3n4/3P4/8/PP1KPPPP/R4BNR w - - 0 10', caption: 'Posición final de la línea: las negras tienen una pieza más.' } },
      { t: 'quiz', fen: '4r1k1/5ppp/8/8/8/8/4QPPP/3R2K1 w - - 0 1', blind: true, q: 'Tablero a ciegas. Blancas: Rg1, De2, Td1; peones f2, g2, h2. Negras: Rg8, Te8; peones f7, g7, h7. Juegan blancas: ¿cuál es el mate en una?', options: ['Dxe8#', 'Td8', 'De7'], answer: 0, explain: 'La dama captura la torre de e8 con jaque y el rey no tiene escapatoria. Td8 no es jaque: la torre de e8 está en medio.' },
      { t: 'quiz', fen: '3r2k1/2q2ppp/8/8/8/8/3R1PPP/3Q2K1 w - - 0 1', blind: true, q: 'A ciegas, un poco más difícil. Blancas: Rg1, Dd1, Td2; peones f2, g2, h2. Negras: Rg8, Td8, Dc7; peones f7, g7, h7. Juegan blancas y dan mate en dos.', options: ['1.Txd8+ Dxd8 2.Dxd8#', '1.Dg4 y 2.Dxg7#', '1.Td7 y 2.Txc7'], answer: 0, explain: 'La torre y la dama en la columna d forman una batería: la torre captura en d8, la dama recaptura y ya no queda ninguna pieza negra para defender la última fila.' },
      { t: 'lichess', theme: 'mateIn2', min: 900, max: 1300, count: 3, prompt: 'Resuelve sin mover las piezas hasta tener la solución completa en la cabeza.' },
    ],
  },
  {
    id: 'p6-ex',
    step: 6,
    exam: true,
    title: 'Examen del paso 6',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '**Examen del paso 6: Táctica avanzada y cálculo.** 10 problemas mezclados sobre lo que has visto en este paso, sin decirte de qué tema es cada uno (como en una partida).\n\nPara superarlo necesitas acertar al menos un **70 %** al primer intento, como en los tests de los libros de Yusupov. Si no llegas, repasa las lecciones del paso y vuelve a intentarlo: cada intento usa problemas distintos.\n\n> Antes de cada jugada: jaques, capturas y amenazas. Sin prisa.',
      },
      { t: 'lichess', theme: 'deflection', min: 1100, max: 1600, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'attraction', min: 1100, max: 1600, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'intermezzo', min: 1100, max: 1600, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'quietMove', min: 1100, max: 1600, count: 2, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'mateIn3', min: 1100, max: 1600, count: 2, prompt: 'Encuentra la mejor jugada.' },
    ],
  },
]
