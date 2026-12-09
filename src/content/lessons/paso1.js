// Paso 1 · Fundamentos: reglas, notación y valor de las piezas.
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1'

export default [
  {
    id: 'p1-1',
    step: 1,
    title: 'El tablero y la notación',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'El tablero tiene **64 casillas** (en español clásico, *escaques*: de ahí el nombre de esta app) en 8 **columnas**, de la *a* a la *h*, y 8 **filas**, del *1* al *8*. Se coloca con la casilla **blanca en la esquina derecha** de cada jugador.\n\nCada casilla se nombra con su columna y su fila: **e4** es la columna *e*, fila *4*. Las blancas empiezan en las filas 1 y 2; las negras, en la 7 y la 8.\n\nTres palabras que usarás todo el rato:\n\n- **Centro**: las casillas d4, e4, d5 y e5. Quien las controla suele mandar en la partida.\n- **Flanco de rey**: las columnas e, f, g y h (donde empieza el rey).\n- **Flanco de dama**: las columnas a, b, c y d.\n\n> Saber nombrar las casillas sin pensar es la base para leer libros, revisar tus partidas y entender al coach. Merece la pena practicarlo hasta que salga solo.',
      },
      { t: 'click', fen: EMPTY, q: 'Haz clic en la casilla **e4**.', answer: ['e4'], explain: 'Columna e, fila 4: una de las cuatro casillas del centro.' },
      { t: 'click', fen: EMPTY, q: 'Ahora en la casilla **c6**.', answer: ['c6'], explain: 'Columna c, fila 6.' },
      { t: 'click', fen: EMPTY, q: 'Busca la casilla **h1**. Fíjate en su color.', answer: ['h1'], explain: 'h1 es blanca: por eso se dice «blanca a la derecha». Si al montar el tablero la casilla de tu derecha es negra, está girado.' },
      { t: 'click', fen: START, q: '¿Dónde empieza la **dama blanca**? Haz clic en ella.', answer: ['d1'], explain: 'La dama empieza en su color: la blanca en d1 (casilla blanca) y la negra en d8 (casilla negra).' },
      { t: 'click', fen: START, q: '¿Y el **rey negro**?', answer: ['e8'], explain: 'Los dos reyes empiezan en la columna e, uno frente al otro.' },
      {
        t: 'text',
        md: 'En la **notación algebraica** cada jugada se escribe con la inicial de la pieza y la casilla de llegada: **R** rey, **D** dama, **T** torre, **A** alfil, **C** caballo. Los peones no llevan letra.\n\n- **x** significa captura: *Cxf7* es «el caballo captura en f7».\n- **+** es jaque y **#** es jaque mate.\n- **O-O** es el enroque corto y **O-O-O** el largo.\n- **=D** indica que un peón corona en dama: *e8=D*.\n- Si dos piezas iguales pueden ir a la misma casilla, se añade la columna o la fila de salida: *Cbd2*, *T1e2*.\n\nUna partida se escribe por parejas: **1.e4 e5 2.Cf3 Cc6** significa que en la jugada 1 las blancas movieron el peón a e4 y las negras a e5; en la 2, cada uno sacó un caballo. Cuando se comenta solo una jugada de negras se ponen tres puntos: *2...Cc6*.\n\nEn la app puedes ver las jugadas con letras en español, en inglés (K, Q, R, B, N) o con dibujos de las piezas: Perfil → Ajustes.',
      },
      {
        t: 'demo',
        fen: START,
        moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'],
        notes: [
          '1.e4: el peón del rey avanza dos casillas. Como es un peón, no lleva letra.',
          '1...e5: los tres puntos indican que es la respuesta de las negras.',
          '2.Cf3: C de caballo y f3 la casilla de llegada.',
          '2...Cc6: el caballo de b8 va a c6 y defiende el peón de e5.',
          '3.Ab5: el alfil sale a b5 y ataca al caballo. Esta es la Apertura Española, una de las más antiguas.',
          '3...a6: el peón pregunta al alfil qué va a hacer. Ya sabes leer una partida.',
        ],
      },
      { t: 'quiz', q: '¿Qué significa **Cxf7+**?', options: ['El caballo captura en f7 y da jaque', 'El alfil va a f7', 'El caballo va a f7 sin capturar', 'La dama captura en f7'], answer: 0, explain: 'C = caballo, x = captura, + = jaque.' },
      { t: 'quiz', q: '¿Cómo se escribe el enroque corto?', options: ['O-O', 'O-O-O', 'Rg1', 'Rxg1'], answer: 0, explain: 'Dos ceros para el corto (lado del rey) y tres para el largo (lado de la dama).' },
      { t: 'quiz', q: 'En una partida lees **14...Dxe4#**. ¿Qué ha pasado?', options: ['Las negras, en su jugada 14, capturan con la dama en e4 y dan mate', 'Las blancas capturan en e4 con jaque', 'Las negras mueven la dama a e4 sin capturar'], answer: 0, explain: 'Los tres puntos dicen que juegan negras, la x que captura y la # que es jaque mate.' },
    ],
  },
  {
    id: 'p1-2',
    step: 1,
    title: 'Cómo se mueve cada pieza',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: '- **Torre**: en línea recta por filas y columnas, tantas casillas como quiera.\n- **Alfil**: en diagonal. Cada alfil se queda siempre en casillas de su color.\n- **Dama**: como torre y alfil juntos. Es la pieza más poderosa.\n- **Rey**: una casilla en cualquier dirección. Nunca puede ir a una casilla atacada.\n- **Caballo**: en forma de L (dos casillas en una dirección y una de lado) y es la única pieza que **salta**.\n- **Peón**: avanza una casilla (dos desde su posición inicial) y **captura en diagonal**, una casilla hacia delante. Nunca retrocede.\n\nRecoge todas las estrellas en el menor número de jugadas.',
      },
      { t: 'stars', piece: 'R', start: 'a1', stars: ['a7', 'f7', 'f2', 'c2'], title: 'Torre' },
      { t: 'stars', piece: 'B', start: 'c1', stars: ['e3', 'g5', 'd8', 'a5'], title: 'Alfil' },
      { t: 'stars', piece: 'Q', start: 'd1', stars: ['d6', 'h2', 'a2', 'e6'], title: 'Dama' },
      { t: 'stars', piece: 'K', start: 'e1', stars: ['e2', 'f3', 'g4', 'h5'], title: 'Rey' },
      { t: 'stars', piece: 'N', start: 'b1', stars: ['c3', 'd5', 'f6', 'h7'], title: 'Caballo' },
      { t: 'stars', piece: 'P', start: 'e2', stars: ['e4', 'e5', 'd6'], blockers: { d6: 'bP' }, title: 'Peón (captura el peón negro)' },
      {
        t: 'text',
        md: 'Las piezas no valen lo mismo en todas las casillas. Un caballo en el centro controla **8 casillas**; en una esquina, solo **2**. Por eso se dice «caballo en el borde, caballo que no muerde».\n\nLo mismo pasa con el alfil y la dama: cuantas más casillas controlan, más útiles son. Esta idea, la **actividad** de las piezas, aparecerá en todo el temario.',
      },
      { t: 'board', fen: '8/8/8/8/4N3/8/8/N7 w - - 0 1', circles: ['c3', 'c5', 'd6', 'f6', 'g5', 'g3', 'f2', 'd2', 'b3', 'c2'], caption: 'El caballo de e4 controla 8 casillas; el de a1, solo 2 (b3 y c2). Centraliza tus piezas.' },
      { t: 'quiz', q: '¿Qué pieza puede saltar por encima de las demás?', options: ['El caballo', 'La dama', 'El alfil', 'Ninguna'], answer: 0, explain: 'Solo el caballo salta; las demás necesitan el camino libre.' },
      { t: 'quiz', q: '¿Cómo captura un peón?', options: ['En diagonal, una casilla hacia delante', 'Hacia delante, como se mueve', 'En cualquier dirección'], answer: 0, explain: 'El peón avanza recto pero captura en diagonal. Por eso un peón bloqueado de frente no puede avanzar, aunque sí capturar a los lados.' },
    ],
  },
  {
    id: 'p1-3',
    step: 1,
    title: 'Capturas y valor de las piezas',
    minutes: 10,
    blocks: [
      {
        t: 'text',
        md: 'Para decidir si una captura o un cambio te convienen, se usa una escala de valores aproximada:\n\n- Peón **1**\n- Caballo **3** y alfil **3**\n- Torre **5**\n- Dama **9**\n- Rey: no se puede cambiar; perderlo es perder la partida.\n\nCambiar un caballo por un alfil es un cambio igualado. Dar una torre por un caballo o un alfil es perder **la calidad** (unos 2 puntos). Dos piezas menores (caballo + alfil) suelen valer algo más que una torre y un peón.\n\n> Antes de capturar, pregúntate siempre: ¿quién puede recapturar? Una captura solo gana material si el rival no puede devolvértela, o si lo que te devuelve vale menos.',
      },
      { t: 'puzzle', fen: '6k1/5ppp/8/3n4/8/8/5PPP/3R2K1 w - - 0 1', solution: ['d1d5'], prompt: 'Juegan blancas. Hay una pieza negra sin defensa: captúrala.', explain: 'El caballo de d5 no tenía defensores: Txd5 gana 3 puntos.' },
      { t: 'puzzle', fen: '6k1/5ppp/2b5/4N3/8/7P/5PP1/6K1 w - - 0 1', solution: ['e5c6'], prompt: 'Tu caballo puede capturar dos cosas. Solo una gana material: ¿cuál?', explain: 'Cxc6 gana un alfil gratis. Cxf7 sería un error: el rey recaptura y pierdes tu caballo (3) por un peón (1).' },
      {
        t: 'quiz',
        fen: '6k1/5ppp/2p1p3/3p4/8/8/3Q1PPP/6K1 w - - 0 1',
        q: 'La dama puede capturar el peón de d5. ¿Es buena idea **Dxd5**?',
        options: ['No: el peón está defendido y perderías la dama (9) por un peón (1)', 'Sí: un peón más siempre es bueno', 'Sí: la dama no se puede capturar'],
        answer: 0,
        explain: 'Los peones de c6 y e6 defienden d5. Antes de capturar, mira siempre quién puede recapturar.',
      },
      { t: 'quiz', q: '¿Cuánto vale una torre, en peones?', options: ['5', '3', '9', '1'], answer: 0, explain: 'La torre vale unos 5 peones: más que un caballo o un alfil (3) y menos que la dama (9).' },
      { t: 'quiz', q: 'Cambias tu torre por el alfil del rival. ¿Cómo queda el material?', options: ['Pierdes unos 2 puntos: has dado «la calidad»', 'Igualado', 'Ganas 2 puntos'], answer: 0, explain: 'Torre (5) por alfil (3): pierdes 2. A veces se hace a propósito, pero tiene que haber un buen motivo.' },
      {
        t: 'text',
        md: '**Ideas clave**\n\n- Peón 1, caballo 3, alfil 3, torre 5, dama 9.\n- Antes de capturar, cuenta quién recaptura.\n- Si una pieza tuya está atacada por otra de **menos valor**, normalmente tienes que moverla aunque esté defendida.\n- Los valores son orientativos: una pieza activa vale más que una encerrada.',
      },
    ],
  },
  {
    id: 'p1-4',
    step: 1,
    title: 'Jaque, jaque mate y ahogado',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: 'Un **jaque** es un ataque al rey. Hay tres formas de salir de él:\n\n1. **Mover el rey** a una casilla segura.\n2. **Capturar** la pieza que da jaque.\n3. **Interponer** una pieza entre el atacante y el rey (no sirve contra el caballo, que salta).\n\nSi no hay ninguna, es **jaque mate** y la partida termina. Si el bando que mueve **no está en jaque pero no tiene ninguna jugada legal**, es **ahogado**: la partida acaba en tablas.\n\n> Cuando te den jaque, revisa las tres opciones. Muchas veces la mejor no es mover el rey, sino capturar o tapar.',
      },
      { t: 'puzzle', fen: '1b2k3/pp6/8/4R3/8/8/6PP/6K1 b - - 0 1', solution: ['b8e5'], prompt: 'Juegan negras y están en jaque. Elige la mejor de las tres formas de salir.', explain: 'Axe5: capturas la torre que da jaque y quedas con una pieza de ventaja. Mover el rey también era legal, pero regalaba la ocasión.' },
      { t: 'quiz', fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1', q: 'Juegan negras y están en jaque. ¿Cómo salen?', options: ['Moviendo el rey a d7, d8, f7 o f8', 'No pueden: es mate', 'Capturando la torre'], answer: 0, explain: 'La torre de e1 da jaque por la columna e, pero el rey tiene casillas libres a los lados.' },
      { t: 'quiz', fen: 'R3k3/8/4K3/8/8/8/8/8 b - - 0 1', q: '¿Y aquí? Juegan negras.', options: ['Es jaque mate', 'El rey puede ir a d7', 'Es ahogado'], answer: 0, explain: 'La torre controla toda la octava fila y el rey blanco quita d7, e7 y f7. No hay salida: mate.' },
      { t: 'quiz', fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', q: 'Juegan negras. ¿Qué ocurre?', options: ['Es ahogado: tablas', 'Es jaque mate', 'El rey puede ir a g8'], answer: 0, explain: 'El rey negro no está en jaque, pero todas sus casillas están atacadas y no tiene otras piezas: ahogado. Con mucha ventaja, ¡cuidado con ahogar al rival!' },
      { t: 'lichess', theme: 'mateIn1', min: 600, max: 800, count: 4, prompt: 'Da mate en una jugada.' },
    ],
  },
  {
    id: 'p1-5',
    step: 1,
    title: 'Enroque, captura al paso y coronación',
    minutes: 12,
    blocks: [
      {
        t: 'text',
        md: '**Enroque**: el rey va dos casillas hacia una torre y la torre salta al otro lado. Solo se puede si:\n\n- ni el rey ni esa torre se han movido,\n- no hay piezas entre ellos,\n- el rey **no está en jaque**, ni **pasa** ni **llega** a una casilla atacada.\n\nQue la torre esté atacada no impide enrocar: solo cuentan las casillas del rey.\n\n**Captura al paso**: si un peón avanza dos casillas y queda al lado de un peón rival en su quinta fila (cuarta para las negras), ese peón puede capturarlo como si hubiera avanzado una. Solo en la jugada inmediatamente siguiente.\n\n**Coronación**: el peón que llega a la última fila se convierte en dama, torre, alfil o caballo. Casi siempre, dama. Coronar en otra pieza se llama **subpromoción**.',
      },
      { t: 'quiz', fen: '4k3/8/8/8/2b5/8/8/4K2R w K - 0 1', q: '¿Pueden las blancas enrocar corto?', options: ['No: el rey pasaría por f1, que ataca el alfil', 'Sí, sin problema', 'No: la torre ya se ha movido'], answer: 0, explain: 'El alfil de c4 controla f1. El rey no puede pasar por una casilla atacada.' },
      { t: 'quiz', fen: '4k3/8/8/8/8/8/6b1/R3K2R w KQ - 0 1', q: 'El alfil negro de g2 ataca la torre de h1. ¿Pueden enrocar largo las blancas?', options: ['Sí: el rey pasa por d1 y llega a c1, que no están atacadas', 'No: la torre de h1 está atacada', 'No: nunca se puede enrocar si hay piezas atacadas'], answer: 0, explain: 'Para el enroque solo cuentan las casillas del rey (e1, d1 y c1). Que otra torre esté atacada no importa, aunque el enroque corto sí sería imposible: el alfil controla f1.' },
      { t: 'puzzle', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', solution: ['e5d6'], skipEngine: true, prompt: 'Las negras acaban de jugar d7-d5. Captura al paso.', explain: 'exd6 a.p.: el peón de e5 captura como si el negro hubiera avanzado solo a d6.' },
      { t: 'puzzle', fen: '7k/1P6/6K1/8/8/8/8/8 w - - 0 1', solution: ['b7b8q'], anyMate: true, prompt: 'Corona el peón y da mate.', explain: 'b8=D# (también b8=T#): el rey negro no tiene casillas.' },
      { t: 'puzzle', fen: '8/pq1P1kpp/r7/8/8/8/PP4PP/R5K1 w - - 0 1', solution: ['d7d8n'], prompt: 'Corona, pero piensa en qué pieza: hay una coronación que gana la dama negra.', explain: 'd8=C+: el nuevo caballo da jaque y ataca a la dama de b7 a la vez. Después de mover el rey, Cxb7. Coronar en dama no ganaba nada.' },
    ],
  },
  {
    id: 'p1-6',
    step: 1,
    title: 'Las tablas',
    minutes: 8,
    blocks: [
      {
        t: 'text',
        md: 'Una partida acaba en **tablas** (empate) por:\n\n- **Ahogado**: el que mueve no tiene jugadas legales y no está en jaque.\n- **Triple repetición**: la misma posición se repite tres veces.\n- **Regla de los 50 movimientos**: 50 jugadas de cada bando sin capturas ni movimientos de peón.\n- **Material insuficiente**: nadie puede dar mate (rey contra rey, rey y caballo contra rey, rey y alfil contra rey).\n- **Acuerdo** entre los jugadores.\n\nUn caso especial de repetición es el **jaque perpetuo**: un bando da jaques sin parar y el otro no puede evitarlos.\n\n> Si vas perdiendo, las tablas son un buen resultado: busca el jaque perpetuo o el ahogado. Si vas ganando, vigila que tu rival no pueda conseguirlos.',
      },
      { t: 'puzzle', fen: '8/6pk/8/8/8/7P/1q4PK/1r1Q4 w - - 0 1', solution: ['d1h5'], prompt: 'Las negras tienen mucho más material y amenazan tu dama. Salva la partida.', explain: 'Dh5+ Rg8 De8+ Rh7 Dh5+: el rey negro no puede escapar de los jaques y la partida acaba en tablas por jaque perpetuo.' },
      { t: 'quiz', q: '¿Cuál de estos finales es tablas por material insuficiente?', options: ['Rey y caballo contra rey', 'Rey y torre contra rey', 'Rey y peón contra rey', 'Rey y dama contra rey'], answer: 0, explain: 'Un caballo solo no puede dar mate. Con torre o dama sí, y el peón puede coronar.' },
      { t: 'quiz', q: 'Vas ganando con mucha ventaja. ¿Qué debes vigilar especialmente?', options: ['No ahogar al rey rival', 'No dar jaques', 'No cambiar piezas'], answer: 0, explain: 'Cuando el rival tiene pocas piezas, comprueba antes de mover que su rey tenga alguna jugada.' },
      { t: 'lichess', theme: 'equality', min: 900, max: 1700, count: 2, prompt: 'Vas perdiendo: busca las tablas.' },
    ],
  },
  {
    id: 'p1-ex',
    step: 1,
    exam: true,
    title: 'Examen del paso 1',
    minutes: 15,
    blocks: [
      {
        t: 'text',
        md: '**Examen del paso 1: Fundamentos.** 10 problemas mezclados sobre lo que has visto en este paso, sin decirte de qué tema es cada uno (como en una partida).\n\nPara superarlo necesitas acertar al menos un **70 %** al primer intento, como en los tests de los libros de Yusupov. Si no llegas, repasa las lecciones del paso y vuelve a intentarlo: cada intento usa problemas distintos.\n\n> Antes de cada jugada: jaques, capturas y amenazas. Sin prisa.',
      },
      { t: 'lichess', theme: 'mateIn1', min: 600, max: 900, count: 4, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'hangingPiece', min: 600, max: 900, count: 3, prompt: 'Encuentra la mejor jugada.' },
      { t: 'lichess', theme: 'promotion', min: 600, max: 1000, count: 3, prompt: 'Encuentra la mejor jugada.' },
    ],
  },
]
