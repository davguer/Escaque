// Offline answers for the coach chat when Claude is not available (outside claude.ai,
// permission declined or AI switched off). Keys are lowercase and accent-free.

export const FAQ = [
  {
    k: ['clavada', 'clavar', 'clavado', 'pin'],
    a: '**La clavada**: una pieza no puede moverse (o no le conviene) porque detrás de ella, en la misma línea, hay otra más valiosa. Si detrás está el rey, la clavada es absoluta y moverla sería ilegal.\n\n- Solo la hacen las piezas de largo alcance: alfiles, torres y damas.\n- Truco: ataca la pieza clavada, a ser posible con un peón, porque no puede escapar.\n\nTienes la lección «La clavada» en el Paso 3 y problemas en Táctica → Por temas.',
  },
  {
    k: ['horquilla', 'ataque doble', 'fork'],
    a: '**La horquilla** (o ataque doble) ataca dos piezas a la vez: el rival solo puede salvar una. El caballo es el especialista, pero también la hacen peones, damas y hasta el rey.\n\n- Busca casillas desde las que una pieza tuya ataque al rey y a otra pieza.\n- Las horquillas con jaque son las más fuertes: el rival no tiene tiempo de salvar la otra pieza.\n\nLección «Ataque doble y horquilla» (Paso 3).',
  },
  {
    k: ['enfilada', 'pincho', 'skewer'],
    a: '**La enfilada** es la clavada al revés: atacas una pieza valiosa (a menudo el rey) y, cuando se aparta, capturas la que estaba detrás en la misma línea. Lección «La enfilada» (Paso 3).',
  },
  {
    k: ['descubierta', 'descubierto', 'jaque doble'],
    a: '**El ataque a la descubierta**: mueves una pieza y destapas el ataque de otra de largo alcance que estaba detrás. Si la pieza que mueves también amenaza algo, el rival tiene dos problemas a la vez. Si las dos dan jaque, es un **jaque doble** y el rey está obligado a moverse. Lección «Ataque a la descubierta y jaque doble» (Paso 3).',
  },
  {
    k: ['pastor', 'mate pastor', 'f7', 'mate del pastor'],
    a: 'El **mate del pastor** es 1.e4 e5 2.Ac4 Cc6 3.Dh5 Cf6?? 4.Dxf7#. El punto débil es f7 (f2 para las blancas), que al principio solo defiende el rey.\n\nCómo defenderte:\n- Tras Dh5, defiende e5 y f7: por ejemplo con g6 o De7, sin dejar piezas sueltas.\n- Después desarrolla piezas atacando a la dama rival: cada ataque es un tiempo que ganas.\n\nLo ves en «Los principios de la apertura» y «Trampas de apertura que debes conocer» (Paso 2).',
  },
  {
    k: ['pierdo piezas', 'perder piezas', 'colgad', 'regalo', 'pierdo material', 'perder material', 'dejo piezas', 'piezas sueltas', 'sin defensa'],
    a: 'Dejar piezas sin defensa es la causa número uno de derrotas hasta unos 1200-1400. La solución es un **hábito**, no talento:\n\n1. Antes de mover, mira qué amenaza la última jugada de tu rival.\n2. Elige tu jugada y comprueba: ¿qué jaques, capturas y amenazas tendrá mi rival después?\n3. En los cambios, cuenta atacantes y defensores.\n\nJuega partidas lentas con el modo entrenamiento (te avisa de cada error y puedes usar «Ver amenazas») y repasa «La comprobación de seguridad» y «Contar atacantes y defensores» (Paso 2).',
  },
  {
    k: ['estudiar', 'estudio', 'semana', 'plan de', 'mejorar', 'mejoro', 'entrenar', 'rutina', 'cuanto tiempo'],
    a: 'Un buen reparto para unos 30-45 minutos al día:\n\n- **Táctica** (10-15 min): problemas cada día; hasta unos 1600 es lo que más rinde.\n- **Una partida lenta** (15 + 10 o más) y su **revisión**: primero piensa tú dónde fallaste, luego mira el análisis.\n- **Una lección** del temario, dos o tres veces por semana.\n- **Finales** poco a poco: mate con torre, oposición, Lucena y Philidor.\n\nEl plan de Inicio ya está ajustado a tu nivel y a los errores que repites.',
  },
  {
    k: ['apertura', 'que abro', 'repertorio', 'que juego con', 'aperturas'],
    a: 'Para empezar, un repertorio pequeño que entiendas:\n\n- Con blancas: **1.e4** y la **Italiana**, o el **Sistema Londres** si prefieres 1.d4.\n- Con negras contra 1.e4: **1...e5**.\n- Con negras contra 1.d4: **1...d5**.\n\nMás importante que memorizar jugadas: controla el centro, desarrolla caballos y alfiles, enroca pronto y no saques la dama demasiado pronto. En Aperturas tienes el repertorio con su entrenador de líneas y, para ir más a fondo, guías completas del **Sistema Londres** (blancas), la **Caro-Kann** y la **India de Rey** (negras).',
  },
  {
    k: ['analizo', 'analizar', 'revisar', 'reviso', 'revision', 'repasar mis partidas', 'mis partidas'],
    a: 'Cómo revisar tus partidas (la pauta de Botvinnik y Dvoretsky):\n\n1. Al terminar y **sin motor**, piensa: ¿en qué momento se torció la partida? ¿Qué dudas tuviste?\n2. Abre la revisión: mientras el motor analiza, te pido ese autoanálisis.\n3. Ve a los **momentos clave** y, en cada error, pulsa **Reintentar** antes de mirar la solución.\n4. Quédate con el patrón (pieza sin defensa, horquilla, plan equivocado…): tus errores vuelven como problemas en el Repaso.',
  },
  {
    k: ['calcular', 'calculo', 'candidatas', 'variantes', 'ver jugadas'],
    a: 'Para calcular mejor (Kotov y los entrenadores modernos):\n\n- Haz primero una lista de **candidatas**, empezando por jaques, capturas y amenazas.\n- Analiza cada rama una vez, hasta una posición tranquila.\n- En cada rama busca la **mejor respuesta del rival**, no la que te conviene.\n- Evalúa al final: material, reyes, actividad.\n\nLecciones «Cómo pensar una jugada» (Paso 5), «Cálculo de variantes» y «Visualización» (Paso 6).',
  },
  {
    k: ['enroque', 'enrocar', 'enroco'],
    a: '**El enroque** mueve el rey dos casillas hacia una torre y la torre salta al otro lado del rey. Condiciones: ni el rey ni esa torre se han movido, no hay piezas en medio, el rey no está en jaque y no pasa ni cae en una casilla atacada. Enrocar pronto pone el rey a salvo y activa la torre. Lección «Enroque, captura al paso y coronación» (Paso 1).',
  },
  {
    k: ['al paso', 'en passant', 'captura al paso'],
    a: '**La captura al paso**: si un peón avanza dos casillas y queda justo al lado de un peón rival, ese peón puede capturarlo como si hubiera avanzado solo una, pero **solo en la jugada inmediatamente siguiente**.',
  },
  {
    k: ['valor', 'cuanto vale', 'puntos de las piezas', 'valen'],
    a: 'Valores orientativos: **peón 1, caballo 3, alfil 3, torre 5, dama 9**. El rey no tiene valor porque no se puede cambiar. Úsalos para decidir cambios, pero recuerda que la actividad de las piezas y la seguridad del rey también cuentan. Lección «Capturas y valor de las piezas» (Paso 1).',
  },
  {
    k: ['oposicion'],
    a: '**La oposición**: dos reyes en la misma columna (o fila) con una casilla en medio. Tiene la oposición quien **no** tiene que mover: el otro rey debe ceder el paso. Es la clave de los finales de rey y peón. Lección «La oposición» (Paso 4).',
  },
  {
    k: ['cuadrado', 'regla del cuadrado'],
    a: '**La regla del cuadrado**: imagina un cuadrado desde el peón hasta su casilla de coronación. Si el rey rival puede entrar en él (teniendo en cuenta a quién le toca mover), alcanza al peón; si no, el peón corona solo. Lección «Rey y peón: la regla del cuadrado» (Paso 4).',
  },
  {
    k: ['lucena', 'philidor', 'final de torre', 'finales de torre', 'torres'],
    a: '**Lucena** (para ganar): tu rey está en la casilla de coronación de su peón y la torre «hace un puente» para tapar los jaques. **Philidor** (para hacer tablas): el defensor pone la torre en su tercera fila hasta que el peón avanza, y entonces da jaques desde atrás. Lección «Finales de torres: Lucena y Philidor» (Paso 4).',
  },
  {
    k: ['zugzwang'],
    a: '**Zugzwang**: cualquier jugada empeora tu posición; estarías mejor si pudieras pasar el turno. Es raro en el medio juego, pero decisivo en los finales (la oposición es un zugzwang). Lección «Jugadas tranquilas y zugzwang» (Paso 6).',
  },
  {
    k: ['desequilibrio', 'que plan', 'que hago cuando no hay', 'no se que hacer', 'sin plan', 'estrategia', 'tres preguntas'],
    a: 'Cuando no hay táctica, hazte las **tres preguntas** de Aagaard: ¿dónde están las debilidades?, ¿cuál es mi peor pieza? y ¿qué quiere hacer mi rival? Y compara los **desequilibrios** (Silman): estructura de peones, piezas buenas y malas, espacio, columnas, seguridad del rey. El plan es mejorar lo que te favorece. Todo el Paso 5 trata de esto.',
  },
  {
    k: ['notacion', 'como se escribe', 'como se apuntan', 'cf3', 'nomenclatura'],
    a: '**Notación algebraica**: cada casilla tiene una letra (columna a-h) y un número (fila 1-8). Las piezas se escriben con su inicial: R (rey), D (dama), T (torre), A (alfil), C (caballo); los peones sin letra. «x» es captura, «+» jaque, «#» mate, O-O enroque corto y O-O-O largo. Ejemplo: Cxe5+ = el caballo captura en e5 dando jaque. En Perfil → Ajustes eliges iconos, notación española o inglesa.',
  },
  {
    k: ['elo', 'rating', 'puntuacion', 'nivel tengo'],
    a: 'El **Elo** mide tu fuerza relativa: si ganas a alguien de más Elo, subes más. En Escaque tienes dos estimaciones: la de partidas contra los bots (solo cuentan las partidas sin ayudas) y la de táctica. Son orientativas, en una escala parecida a la de las webs de ajedrez, pero no son oficiales.',
  },
  {
    k: ['tablas', 'ahogado', 'empate', 'repeticion'],
    a: 'Hay **tablas** por: rey ahogado (el que mueve no tiene jugadas legales y no está en jaque), triple repetición de la posición, 50 jugadas sin capturas ni movimientos de peón, material insuficiente para dar mate o acuerdo entre los jugadores. Lección «Las tablas» (Paso 1).',
  },
  {
    k: ['jaque mate', 'como gano', 'dar mate', 'mate con torre', 'mate con dama'],
    a: 'Se gana dando **jaque mate**: el rey rival está atacado y no puede escapar (ni moverse, ni tapar, ni capturar a la pieza que da jaque). Aprende primero los mates básicos con dama y con torre, y los patrones como el mate del pasillo. Lecciones «Patrones de mate en una» y «Mates básicos con dama y torre» (Paso 2).',
  },
  {
    k: ['brillante', 'genial', 'clasificacion', 'imprecision', 'error grave', 'blunder', 'excelente'],
    a: 'Cada jugada se clasifica por cuántos **puntos esperados** pierde (tu probabilidad de ganar más la mitad de la de tablas): mejor (0), excelente (hasta 0,02), buena (hasta 0,05), imprecisión (hasta 0,10), error (hasta 0,20) y error grave (más). **Brillante** es un buen sacrificio de material; **genial**, la única jugada buena o la que cambia el resultado; **oportunidad perdida**, no castigar un error del rival.',
  },
  {
    k: ['precision', 'accuracy', 'porcentaje'],
    a: 'La **precisión** mide lo cerca que estuviste de las jugadas del motor según cómo cambia tu probabilidad de ganar tras cada jugada (fórmula pública de lichess). Por encima de 90 % es una partida excelente; los jugadores de club suelen moverse entre el 70 y el 85 %.',
  },
  {
    k: ['woodpecker', 'ciclos', 'ciclo'],
    a: '**Ciclos (método Woodpecker)**: resuelves un bloque de problemas y lo repites entero varias veces, cada vez más rápido, para que los patrones se vuelvan automáticos. En Táctica → Ciclos eliges un bloque de 25, 50 o 100 problemas de tu nivel.',
  },
  {
    k: ['repaso', 'olvido', 'repeticion espaciada'],
    a: 'Los problemas que fallas y los errores de tus partidas vuelven en **Táctica → Repaso** a los 1, 3, 7, 14 y 30 días: repasar justo antes de olvidar fija lo aprendido.',
  },
  {
    k: ['visualiz', 'a ciegas', 'ver el tablero', 'imaginar'],
    a: 'La **visualización** se entrena: colores y coordenadas de las casillas sin mirar, seguir jugadas sin tablero, resolver problemas sin mover piezas hasta tener la solución completa y, poco a poco, posiciones a ciegas. Lección «Visualización» (Paso 6).',
  },
  {
    k: ['bot', 'bots', 'rival', 'contra quien juego', 'dificultad'],
    a: 'Los bots van de 250 a 3190 de Elo. Para aprender, elige uno que te gane a veces pero no siempre: el plan de Inicio te propone el adecuado según tu Elo estimado. Por debajo de 1500 juegan con errores humanos (a veces dejan piezas); por encima usan el nivel limitado de Stockfish. Cada uno tiene su carácter y sus aperturas favoritas (por ejemplo, Lola intenta el mate del Pastor y Bruno juega gambitos), así que también sirven para practicar contra aperturas concretas.',
  },
  {
    k: ['tiempo', 'reloj', 'ritmo', 'blitz', 'rapidas'],
    a: 'Para aprender, juega **lento** (15 + 10 o sin reloj): necesitas tiempo para revisar jaques, capturas y amenazas en cada jugada. Las partidas rápidas sirven para divertirse, pero refuerzan los hábitos que ya tienes, buenos o malos.',
  },
  {
    k: ['sacrificio', 'sacrificar', 'entregar'],
    a: 'Un **sacrificio** entrega material a cambio de algo más valioso: mate, recuperar más material, un ataque o un peón imparable. A tu nivel, sacrifica cuando puedas calcularlo hasta una posición claramente buena. Lección «Sacrificios» (Paso 6).',
  },
]

FAQ.push(
  {
    k: ['practica', 'practicas', 'drill', 'estrellas'],
    a: 'En **Prácticas** juegas posiciones contra Stockfish con un objetivo concreto (dar mate, coronar, aguantar las tablas) y consigues de una a tres estrellas según las jugadas que necesites. Son los ejercicios de técnica que pondría un profesor: mates básicos, finales de peones y de torres, rematar una ventaja y defender. Repítelas hasta tener las tres estrellas.',
  },
  {
    k: ['logro', 'logros', 'medalla'],
    a: 'Los **logros** (Perfil → Logros) son pequeñas metas que premian la constancia y el estudio variado: jugar, revisar tus partidas, resolver problemas, completar lecciones y prácticas. No cuentan para nada más: son para motivarte.',
  },
  { k: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches'], a: '¡Hola! Pregúntame lo que quieras sobre cómo estudiar, aperturas, táctica, finales o cómo funciona la app. Aquí van unas ideas:' },
  { k: ['gracias'], a: '¡A ti! Recuerda: un poco cada día rinde más que una sesión larga de vez en cuando.' },
)

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Best offline answer for a question, or null. Longer keyword matches weigh more. */
export function faqAnswer(question) {
  const q = norm(question)
  let best = null
  let bestScore = 0
  for (const e of FAQ) {
    let s = 0
    for (const k of e.k) if (q.includes(k)) s += k.length
    if (s > bestScore) {
      bestScore = s
      best = e
    }
  }
  return best ? best.a : null
}

export const FAQ_SUGGESTIONS = ['¿Qué estudio esta semana?', '¿Cómo dejo de perder piezas?', '¿Qué aperturas me recomiendas?', '¿Cómo reviso mis partidas?', '¿Qué hago cuando no hay táctica?', '¿Cómo calculo mejor?']
