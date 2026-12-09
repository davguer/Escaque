// Paso 4 · Finales esenciales: rey y peón, finales de torre, dama contra peón y piezas menores.

export default [
  {
    id: 'p4-1',
    step: 4,
    title: 'Rey y peón: la regla del cuadrado',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Capablanca empezaba su manual por los finales: con pocas piezas se ve con claridad cómo trabaja cada una, y las técnicas que aprendas aquí las usarás toda la vida.\n\nLa primera es una cuenta rápida. Para saber si un rey alcanza a un peón pasado sin ayuda, imagina un **cuadrado** que va desde el peón hasta la fila de coronación (tantas casillas de lado como le faltan al peón para coronar). Si el rey **puede entrar** en el cuadrado en su jugada, alcanza al peón. Si no, el peón corona.\n\n> Si el peón está en su casilla inicial, cuenta como si ya hubiera avanzado una casilla: puede avanzar dos de golpe.',
      },
      { t: 'board', fen: '8/8/8/1P3k2/8/8/8/7K w - - 0 1', arrows: [['b5', 'e5', 'yellow'], ['e5', 'e8', 'yellow'], ['b5', 'b8', 'yellow']], caption: 'El cuadrado del peón de b5 va de b5 a e5 y sube hasta b8-e8. El rey negro de f5 está justo fuera.' },
      { t: 'quiz', fen: '8/8/8/1P3k2/8/8/8/7K w - - 0 1', q: 'Juegan **blancas**. ¿Alcanza el rey negro al peón?', options: ['No: el peón corona', 'Sí, lo alcanza'], answer: 0, explain: 'Tras b6, el cuadrado se reduce (b6-d6-d8-b8) y el rey de f5 ya no puede entrar.' },
      { t: 'quiz', fen: '8/8/8/1P3k2/8/8/8/7K b - - 0 1', q: 'Misma posición, pero juegan **negras**. ¿Y ahora?', options: ['Sí: Re5 entra en el cuadrado y lo alcanza', 'No, el peón corona igual'], answer: 0, explain: 'Re5 pisa la esquina del cuadrado (b5-e5-e8-b8) y llegará a tiempo.' },
      { t: 'quiz', fen: '8/8/8/8/5k2/8/1P6/7K b - - 0 1', q: 'Juegan negras. El peón blanco está en b2, su casilla inicial. ¿Lo alcanza el rey?', options: ['Sí: el cuadrado se cuenta desde b3 (b3-g3-g8-b8) y el rey de f4 ya está dentro', 'No: el peón está muy lejos para el rey'], answer: 0, explain: 'Con el peón en su casilla inicial, cuenta el cuadrado como si estuviera en b3. El rey de f4 está dentro: Re5, Rd6… y llega a tiempo.' },
      { t: 'play', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', maxMoves: 12, prompt: 'Corona el peón. Pista: con el rey delante del peón en sexta fila, se gana siempre.' },
    ],
  },
  {
    id: 'p4-2',
    step: 4,
    title: 'La oposición',
    minutes: 18,
    blocks: [
      {
        t: 'text',
        md: 'Dos reyes están en **oposición** cuando están en la misma fila o columna con **una casilla entre ellos**. Quien **no** tiene que mover «tiene la oposición»: el otro rey debe ceder el paso.\n\nEn los finales de rey y peón contra rey:\n\n- El bando fuerte quiere llevar su rey **por delante del peón**, hasta las **casillas clave**: las tres casillas dos filas por delante del peón (para un peón en e4, son d6, e6 y f6). Si su rey llega a una de ellas, gana siempre.\n- El bando débil quiere ponerse **delante del peón** y, cuando los reyes se enfrenten, tener la oposición.\n- Excepción importante: con un **peón de torre** (columna a o h), si el rey defensor llega a la esquina, son tablas casi siempre.\n\n> Defendiendo: retrocede en línea recta delante del peón y, cuando el rey rival se ponga delante del suyo, colócate enfrente.',
      },
      { t: 'board', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', arrows: [['e4', 'e6', 'yellow']], circles: ['d4', 'e4', 'f4'], caption: 'Las casillas clave de un peón en e2 son d4, e4 y f4. El rey blanco ya está en una: gana aunque le toque mover.' },
      { t: 'play', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: 'promote', maxMoves: 15, prompt: 'Gana: corona el peón sin dejar que el rey negro lo bloquee.' },
      {
        t: 'text',
        md: 'Ahora cambia de bando. En esta posición juegas con **negras** y tu rival tiene un peón de más. La partida es tablas si defiendes bien: mantente delante del peón y quédate con la oposición en el momento justo. Si tienes que ceder casilla, cede hacia un lado y vuelve enfrente en cuanto puedas.',
      },
      { t: 'play', fen: '8/8/3k4/8/3P4/3K4/8/8 b - - 0 1', goal: 'hold', maxMoves: 15, prompt: 'Juegas con negras: aguanta las tablas durante 15 jugadas (o consigue el ahogado o las tablas por regla).' },
    ],
  },
  {
    id: 'p4-3',
    step: 4,
    title: 'El rey activo',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'En el medio juego el rey se esconde, pero en el final se convierte en **una pieza de ataque**: vale casi tanto como una pieza menor. Cuando se cambian las damas, lleva el rey **al centro** cuanto antes.\n\nUn rey activo:\n\n- defiende sus peones y ataca los del rival,\n- escolta a sus peones pasados hacia la coronación,\n- se cuela en el campo enemigo por las casillas que los peones ya no pueden cubrir.\n\n> En los finales de peones, el rey más activo suele decidir la partida. Un solo tiempo de diferencia puede ser ganar o perder.',
      },
      { t: 'puzzle', fen: '8/5k2/p5p1/1p5p/1P1K3P/P5P1/8/8 w - - 0 1', solution: ['d4c5'], prompt: 'Los peones están equilibrados, pero un rey es mucho más activo que el otro. ¿Cómo se aprovecha?', explain: 'Rc5: el rey se cuela por c5 y b6 para comerse los peones de b5 y a6. El rey negro llega tarde a defenderlos.' },
      { t: 'play', fen: '8/5k2/p5p1/1p5p/1P1K3P/P5P1/8/8 w - - 0 1', goal: 'promote', maxMoves: 30, prompt: 'Ahora juégalo entero contra el motor: entra con el rey, gana los peones y corona.' },
      { t: 'lichess', theme: 'pawnEndgame', min: 800, max: 1250, count: 4, prompt: 'Final de peones: precisión.' },
    ],
  },
  {
    id: 'p4-4',
    step: 4,
    title: 'Peones pasados y coronación',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Un **peón pasado** no tiene peones rivales delante ni en las columnas vecinas: nada le impide avanzar salvo las piezas. «Los peones pasados deben avanzar», decía Nimzowitsch. Cuanto más avanzado, más peligroso: obliga al rival a usar piezas para pararlo.\n\nIdeas que debes conocer:\n\n- **Peón pasado alejado**: un peón pasado lejos del resto atrae al rey rival hacia un lado; mientras tanto, tu rey se come los peones del otro.\n- **Peones pasados unidos**: dos peones pasados en columnas vecinas se protegen entre sí y son muy difíciles de parar.\n- **Ruptura**: a veces se puede **crear** un peón pasado sacrificando peones. Mira el ejemplo clásico.\n\n> Para parar un peón pasado, lo mejor es **bloquearlo** con una pieza justo delante (Nimzowitsch decía que el caballo es el mejor bloqueador).',
      },
      { t: 'puzzle', fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', solution: ['b5b6', 'a7b6', 'c5c6', 'b7c6', 'a5a6'], prompt: 'Los reyes están lejos. Crea un peón pasado que corone.', explain: 'b6! Si axb6, c6! bxc6 a6 y el peón de a corona; si cxb6, a6! bxa6 c6. Tres peones contra tres, y uno de ellos acaba coronando.' },
      { t: 'lichess', theme: 'promotion', min: 800, max: 1300, count: 3, prompt: 'Lleva el peón a coronar.' },
      { t: 'lichess', theme: 'advancedPawn', min: 800, max: 1250, count: 3, prompt: 'El peón avanzado decide.' },
    ],
  },
  {
    id: 'p4-5',
    step: 4,
    title: 'Finales de torres: Lucena y Philidor',
    minutes: 20,
    blocks: [
      {
        t: 'text',
        md: 'Los finales de torres son los más frecuentes de todos. Dos posiciones hay que saberlas de memoria, porque aparecen una y otra vez:\n\n**Lucena (para ganar).** Tu rey está delante de tu peón en séptima y el rey rival está cortado lateralmente. La técnica es **construir un puente**: lleva tu torre a la cuarta fila; cuando tu rey salga de delante del peón, la torre interpondrá en la columna de los jaques laterales.\n\n**Philidor (para hacer tablas).** Si defiendes con torre contra torre y peón, coloca tu rey delante del peón y tu torre en tu **tercera fila** (la sexta, si juegas con negras), impidiendo que el rey rival avance. Cuando el peón llegue a esa fila, ya no puede proteger a su rey: pasa la torre atrás y da **jaques desde lejos**.',
      },
      { t: 'board', fen: '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1', arrows: [['d1', 'd4', 'best']], caption: 'Posición de Lucena. El plan empieza con Td4: la torre se prepara para cubrir al rey de los jaques.' },
      { t: 'play', fen: '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1', goal: 'promote', maxMoves: 25, prompt: 'Construye el puente y corona el peón.' },
      { t: 'board', fen: '4k3/1R6/7r/3KP3/8/8/8/8 b - - 0 1', arrows: [['h6', 'a6', 'yellow']], caption: 'Posición de Philidor. La torre negra vigila la sexta fila: el rey blanco no puede pasar a e6 ni d6.' },
      { t: 'play', fen: '4k3/1R6/7r/3KP3/8/8/8/8 b - - 0 1', goal: 'hold', maxMoves: 15, prompt: 'Juegas con negras: aplica la defensa de Philidor y aguanta 15 jugadas.' },
      { t: 'lichess', theme: 'rookEndgame', min: 900, max: 1300, count: 3, prompt: 'Final de torres.' },
    ],
  },
  {
    id: 'p4-6',
    step: 4,
    title: 'Finales prácticos',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Consejos para jugar los finales de tus partidas:\n\n- **Activa el rey** antes que nada: en el final deja de ser un estorbo y se convierte en una pieza de ataque.\n- **Crea un peón pasado** y empújalo: suele decidir la partida.\n- Si vas por delante en material, **cambia piezas, no peones**. Si vas por detrás, cambia peones: con pocos peones en el tablero, las tablas son más probables.\n- Las **torres van detrás de los peones pasados**: de los tuyos para empujarlos y de los del rival para frenarlos (la llamada regla de Tarrasch).\n- **No te precipites**: si tu rival no tiene contrajuego, mejora primero el rey y las piezas, y solo después fuerza la posición.\n- **Calcula los finales de peones hasta el final**: son casi matemáticos y un error ya no se arregla.\n- Conoce las **tablas de manual**: alfiles de distinto color, peón de torre con el rey defensor en la esquina y peón de torre con el alfil «equivocado».',
      },
      { t: 'quiz', fen: '8/r5k1/P7/8/8/8/6K1/R7 w - - 0 1', q: '¿Qué torre está mejor colocada?', options: ['La blanca: detrás del peón pasado, gana actividad con cada avance', 'La negra: delante del peón, lo bloquea', 'Están igual de bien'], answer: 0, explain: 'La torre que está detrás del peón pasado ve más casillas a medida que el peón avanza. La que está delante queda atada a bloquearlo y apenas puede moverse.' },
      {
        t: 'text',
        md: '**El alfil «equivocado».** Con alfil y peón de torre contra rey solo, si el alfil **no controla la casilla de coronación** y el rey defensor llega a esa esquina, son **tablas**: nadie puede echarlo de allí, y si se insiste, el rey defensor acaba ahogado.\n\nEjemplo: el peón blanco de h corona en h8, que es una casilla oscura. Con un alfil de casillas claras, las blancas no pueden ganar si el rey negro está en la esquina.',
      },
      { t: 'quiz', fen: '7k/8/8/5K1P/2B5/8/8/8 w - - 0 1', q: 'Las blancas tienen alfil y peón de más. ¿Cómo acaba esta posición con buen juego de las negras?', options: ['Tablas: el alfil es de casillas claras y no controla h8', 'Ganan las blancas: van una pieza y un peón por delante', 'Depende de a quién le toque mover'], answer: 0, explain: 'El rey negro va de h8 a g8 y vuelve. Si las blancas cubren g8 con el alfil y el peón llega a h7, el rey negro queda ahogado. Con un alfil de casillas oscuras, en cambio, sí se ganaría.' },
      { t: 'play', fen: '8/8/8/8/1b1k3p/5K2/8/8 w - - 0 1', goal: 'hold', maxMoves: 10, prompt: 'Te toca defender: las negras tienen alfil y peón de más, pero su alfil (de casillas oscuras) no controla h1. Lleva tu rey a la esquina y aguanta 10 jugadas.' },
      { t: 'lichess', theme: 'endgame', min: 900, max: 1300, count: 4, prompt: 'Encuentra la jugada precisa en el final.' },
    ],
  },
  {
    id: 'p4-7',
    step: 4,
    title: 'Dama contra peón en séptima',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: 'Si tu rival tiene un peón a punto de coronar, con su rey al lado, y tú tienes una dama con tu rey lejos, ¿se gana?\n\nLa técnica es una escalera de jaques:\n\n1. Da jaques (o clava el peón) acercándote, hasta obligar al rey rival a ponerse **delante de su propio peón**.\n2. En ese momento el peón no puede avanzar: tienes **un tiempo libre** para acercar tu rey.\n3. Repite hasta que tu rey llegue y caiga el peón.\n\nAtención a las excepciones: con un **peón de alfil** (c o f) o **de torre** (a o h) en séptima, el bando débil suele salvarse por ahogado si tu rey está lejos. Con un peón central o de caballo, la dama gana.\n\n> Ejemplo de la trampa del peón de alfil: si el rey defensor se va a la esquina, capturar el peón deja al rey sin jugadas: ahogado.',
      },
      { t: 'play', fen: '7K/8/8/8/1Q6/8/3pk3/8 w - - 0 1', goal: 'capture', maxMoves: 30, prompt: 'Gana el peón de d2 con la técnica de la escalera: jaques hasta que el rey negro tape a su peón, y entonces acerca tu rey.' },
      { t: 'quiz', q: 'Tu dama contra un peón negro en c2 apoyado por su rey, y tu rey está muy lejos. ¿Qué suele pasar?', options: ['Tablas: el rey negro se esconde en la esquina y, si capturas el peón, queda ahogado', 'Ganas siempre', 'Pierdes'], answer: 0, explain: 'Con peones de alfil y de torre en séptima, el defensor usa el truco del ahogado. Por eso conviene tener el rey cerca antes de llegar a ese final.' },
    ],
  },
  {
    id: 'p4-8',
    step: 4,
    title: 'Alfiles y caballos en el final',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Las piezas menores tienen caracteres distintos en el final:\n\n- **Alfiles de distinto color** (uno en casillas blancas y otro en negras): son el final más tablífero que existe. Incluso con uno o dos peones de menos, el defensor suele salvarse bloqueando con el alfil las casillas de su color.\n- **Alfil bueno y alfil malo**: si tus peones están en casillas del mismo color que tu alfil, este queda bloqueado (alfil malo). Pon los peones en el color contrario a tu alfil.\n- **Caballo contra peones de torre**: al caballo le cuesta parar peones en los bordes. Un peón de torre rápido puede ganarle la carrera.\n- **Alfil contra caballo** con peones en los dos flancos: suele ser mejor el alfil, que llega rápido de un lado a otro.\n\n> Antes de cambiar piezas para ir a un final, piensa qué pieza menor se queda cada uno: muchas partidas se deciden ahí.',
      },
      { t: 'quiz', q: 'Vas un peón por detrás y quedan alfiles de distinto color. ¿Cuál es tu plan?', options: ['Bloquear con el alfil las casillas de su color y buscar las tablas', 'Cambiar los alfiles', 'Avanzar todos tus peones'], answer: 0, explain: 'Con alfiles de distinto color, el bando fuerte casi nunca puede forzar el paso de sus peones si el defensor los bloquea con su alfil.' },
      { t: 'quiz', q: 'Tienes alfil de casillas blancas. ¿Dónde te conviene poner tus peones, en general?', options: ['En casillas negras, para que el alfil tenga libres las blancas', 'En casillas blancas, para que el alfil los defienda', 'Da igual'], answer: 0, explain: 'Si los peones ocupan las casillas del color del alfil, le quitan movilidad: es un «alfil malo».' },
      { t: 'lichess', theme: 'bishopEndgame', min: 800, max: 1300, count: 3, prompt: 'Final de alfiles.' },
      { t: 'lichess', theme: 'knightEndgame', min: 800, max: 1400, count: 2, prompt: 'Final de caballos.' },
    ],
  },
  {
    id: 'p4-ex',
    step: 4,
    exam: true,
    title: 'Examen del paso 4',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '**Examen del paso 4: Finales esenciales.** 10 problemas mezclados sobre lo que has visto en este paso, sin decirte de qué tema es cada uno (como en una partida).\n\nPara superarlo necesitas acertar al menos un **70 %** al primer intento, como en los tests de los libros de Yusupov. Si no llegas, repasa las lecciones del paso y vuelve a intentarlo: cada intento usa problemas distintos.\n\n> Antes de cada jugada: jaques, capturas y amenazas. Sin prisa.',
      },
      { t: 'lichess', theme: 'pawnEndgame', min: 900, max: 1400, count: 4, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'rookEndgame', min: 900, max: 1400, count: 3, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'promotion', min: 900, max: 1400, count: 3, prompt: 'Encuentra la mejor jugada.' },
    ],
  },
]
