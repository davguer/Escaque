# Escaque — estado del proyecto

App de ajedrez personal (estilo chess.com, solo contra bots) publicada como artifact:
https://claude.ai/artifact/E3nRrLSDZBM9TY7VQ8YAU4

## Historia
- Intento 1 (19-oct, ~3 h): plan aprobado por el usuario (nivel «juego a veces», coach IA + coach automático, uso sobre todo en PC). App completa y probada; falló solo la publicación (rutas de `files`).
- Intento 2: empezó de cero en otro contenedor y quedó a medias (guardado en /home/claude/escaque-v2; de ahí salen methods.js y faq.js, adaptados).
- Intento 4 (20-oct): reconstruido el intento 1 desde la transcripción (replay de escrituras y comandos), build idéntico, tests e2e OK, publicado v1.
- 20-oct (continuación): ampliación grande.
  - Lecciones: 48 en 6 pasos (antes 36), todas con posiciones comprobadas con Stockfish (`tests/validate-lessons.mjs`: 0 errores) y recorridas de principio a fin en el navegador (`tests/e2e-flows.cjs alllessons`).
  - Nuevas: contar atacantes/defensores, trampas de apertura, cómo revisar partidas, patrones de mate, piezas atrapadas, dama contra peón, alfiles y caballos, las tres preguntas (Aagaard), convertir una ventaja, defenderse, interferencia/despeje/rayos X, visualización (con tablero a ciegas).
  - Coach: «Cómo trabajamos» con 13 métodos y fuentes verificadas; respuestas offline (FAQ) y sugerencias en el chat cuando no hay IA; ajuste de profundidad de la IA (modelTier).
  - Prueba de nivel (10 problemas adaptativos, estimación MAP con modelo logístico) en la bienvenida y en Perfil.
  - Autoanálisis guiado en la revisión (Botvinnik/Dvoretsky): el alumno señala dónde se torció la partida y por qué; después se compara con el motor y se acumulan estadísticas.
  - Bots con frases propias (y en modo entrenamiento reconocen sus errores gordos).

- 20-oct (tarde, tras «retómalo donde lo dejaste»): publicada v3 y segunda ronda de ampliación.
  - Prácticas: 15 posiciones contra Stockfish con objetivo y estrellas (src/content/drills.js; validadas con tests/validate-drills.mjs y calibradas con scripts/sim-drill.mjs) + entrenador de coordenadas (30 s).
  - Motor compartido para jugar posiciones con objetivo: src/logic/vsengine.js (lecciones y prácticas).
  - Exámenes p1-ex … p6-ex (10 problemas mezclados, 70 % para superar, problemas distintos en cada intento).
  - Repertorio: +7 líneas y la trampa del Arca de Noé; tests/check-repertoire-engine.mjs comprueba que ninguna jugada propia pierde más de 60 cp.
  - Bots con aperturas favoritas (OPENINGS en src/logic/bots.js) y retratos SVG propios (src/ui/faces.js).
  - Logros (src/logic/achievements.js, pestaña Perfil → Logros), estadísticas ampliadas, problema del día, resumen semanal (registro diario en profile.log), glosario (src/content/glossary.js) y explicación de cada tema de táctica (src/content/themes.js).

- 20-oct (noche): corrección del fallo «las partidas no se guardan / el mate no acaba la partida».
  - Causa: la base de datos del artifact entrega los documentos CONGELADOS (Object.freeze). Tras recargar, el perfil se mezclaba con esos objetos y cualquier cambio in situ (registro diario, estadísticas por color…) lanzaba «object is not extensible» dentro de finishAndSave: no se guardaba la partida y el final (modal, tarjeta del coach) no se mostraba.
  - Arreglo: store.js clona todo lo que viene de la base de datos (plain), cola de escrituras con tiempo límite (dbWrite), partidas pendientes de subir (escaque:pending) que se muestran igualmente y se suben al reconectar; el final de partida se pinta antes de guardar y finishAndSave nunca rechaza; GameSession.emit captura rechazos de oyentes async.
  - Test: `node tests/e2e-mate.cjs [local|training|db|dbhang]` (mate del pastor; db = base de datos falsa que congela y persiste entre recargas; dbhang = escrituras de partidas que nunca responden).
  - Clic derecho en una casilla: ahora la rellena de rojo como chess.com (Mayús verde, Alt azul, Ctrl amarillo); arrastrar con clic derecho sigue dibujando flechas.

- 22-oct: aperturas para aprender a fondo (petición del usuario: Londres con blancas, India de Rey y Caro-Kann con negras).
  - 15 líneas nuevas en src/content/repertoire.js: Londres (4: contra …d5/…e6, …c5/…Db6, fianchetto, …Af5), Caro-Kann (5: Clásica, Avance, Cambio, Panov, Dos Caballos) e India de Rey (6: Mar del Plata, Cambio, Sämisch, Cuatro Peones, Fianchetto, contra el Londres) + trampa «mate de la coz en la Caro-Kann».
  - GUIDES (mismo archivo): guía de cada apertura (formación, planes, respuestas, errores típicos, cómo estudiarla), con tarjetas destacadas y modal en Aperturas → Mi repertorio; filtro Todas/Con blancas/Con negras y «Ver las líneas».
  - Líneas elegidas con fuentes (Wikipedia: London System, Caro–Kann, King's Indian y sus variantes; thechessworld para la Mar del Plata) y comprobadas con Stockfish: ninguna jugada propia pierde más de 60 cp (prof. 16-18). Las de la India de Rey quedan en +0,7/+0,8 para blancas: `minEval: -100` en esas líneas (tests/check-repertoire-engine.mjs lo respeta).
  - Las notas nuevas usan SAN inglés para las piezas (coachText las muestra en la notación elegida); coachText ya no corta la línea tras «…».
  - Traducción de nombres de aperturas: «Short Variation» → «Variante Short» (no «Corta»), Four Pawns / Two Knights traducidos (scripts/opening-names.mjs + build-openings).
  - Test: `node tests/e2e-flows.cjs guides` (tarjetas, guía, entrenar una línea con blancas y otra con negras, filtro, salto, trampa).

- 9-dic: arrastre de piezas y pantalla completa.
  - Al arrastrar, la pieza se quedaba desplazada del puntero (la propiedad CSS `scale` de .pc.dragging también escalaba la traslación). Ahora la ampliación va en el mismo transform, después de la traslación, y la pieza salta centrada bajo el puntero al pulsar, como en chess.com. Test: `node tests/e2e-drag.cjs`.
  - Pantalla completa (html.focus-mode): botón «Pantalla completa» en el menú lateral (solo en pantallas con tablero), tecla F, botón flotante en el móvil; oculta el menú y los títulos y agranda el tablero; Esc o el botón de arriba a la derecha para salir; también pide la pantalla completa del navegador si el marco lo permite. Test: `node tests/e2e-fullscreen.cjs`.
  - Contenedor nuevo: el código se restauró de src-backup; vendor/chess.mjs (que no estaba en la copia) se reconstruyó desde chess.js (github jhlywa/chess.js, src/chess.ts + node.ts + nuestro vendor/chessjs/pgn.ts, `bun build --format esm`) y ahora entra en la copia. Los archivos del motor (engine/) no se pudieron descargar aquí (npm y el artifact no lo permiten por tamaño): build-app los omite con un aviso y los tests locales van sin Stockfish; el artifact conserva los suyos.

- 9-dic (noche): ejercicios del libro de David, Dan Heisman, *Everyone's 2nd Chess Book*, cap. 2, apartados 2.1 y 2.2 (PDF escaneado en los archivos del proyecto; págs. 27-35 del libro = 28-36 del PDF).
  - Prácticas → «Del libro · 2.1» y «Del libro · 2.2» (src/views/book.js, contenido en src/content/heisman.js, tablero con obstáculos en src/logic/vision.js; resultados en profile.book).
  - 2.1: caza del peón al azar (torre, alfil, rey, dama, caballo), caza con obstáculos (la serie de 4 posiciones del libro con torre en f3 y peón en b6, más versión al azar), campos de fuerza (marcar las casillas que controla la pieza, al azar), viajes del caballo, de esquina a esquina, test «Chess IQ» cronometrado (+10 s por casilla prohibida) y los laberintos A-E.
  - 2.2: la escalera de dos torres jugando la línea del libro, «¿dónde da mate la dama?» (posición del libro, más 3 nuestras) y mates contra Stockfish (D+T, 2D, 2T desde la posición del libro).
  - Copyright: solo posiciones y soluciones como datos; las explicaciones son nuestras y se cita la fuente. Las posiciones extra están marcadas como «posición nuestra».
  - Comprobado: `node tests/validate-heisman.mjs` (rutas mínimas, líneas del libro, mates, Stockfish) y `node tests/e2e-book.cjs [movil]` (resuelve los 23 ejercicios en el navegador).
  - Notas de transcripción: en el laberinto D la línea del libro (16 saltos) es legal pero no la más corta (hay una de 14: d7-c5 directo en vez de d7-b8-a6-c5); la app acepta cualquier ruta y da tres estrellas con el mínimo.

- 9-dic (noche): Escaque como página web normal en GitHub Pages (https://davguer.github.io/Escaque/).
  - La app ya funcionaba sin `window.claude` (localStorage, FAQ offline); ahora además: descargas con un enlace normal del navegador (caps.js, `inClaude`), textos de «Tus datos» y de bienvenida sin referencias a la cuenta de Claude fuera de claude.ai, y los ajustes del coach con IA se ocultan en la web.
  - build-app genera `dist/web/` (documento completo con lang=es, favicon, engine/ y data/ al lado, rutas relativas: funciona bajo /Escaque/). GitHub Pages sirve el .wasm como application/wasm, así que Stockfish va en WebAssembly.
  - Workflow `.github/workflows/pages.yml`: en cada push a main comprueba el sha256 del motor, construye con bun y despliega dist/web. Requiere Settings → Pages → Source = GitHub Actions (y repo público con cuenta gratuita).
  - El progreso de la web y el del artifact son independientes: se pasa con Perfil → Ajustes → «Exportar copia» / «Importar copia».
  - Test: `node tests/e2e-web.cjs [url]` (sirve dist/web bajo /Escaque/ o abre la web publicada: arranque, Stockfish, bot, problemas, «Del libro», exportar).

- 19-dic: Sistema Londres a fondo, primera parte (petición de David: el Londres será su apertura con blancas).
  - De 4 a 24 líneas en src/content/repertoire.js, con subapartados (`sub`) según la primera respuesta negra: contra 1…d5 (13), contra 1…Nf6 (7) y otras primeras jugadas (4: Holandesa clásica, Leningrado, Moderna, 1…c5). Se conservan los ids de las 4 líneas antiguas.
  - 7 trampas del Londres (TRAPS con `group: 'Sistema Londres'`; la pestaña Trampas las agrupa): Bxh7+ contra …Nd7, …Qxb2? Nxd5, …g5? Nxg5, …Bd6?? con el caballo en d7, …e5?! en la India de Rey, …Bf5?? contra Qc2, …Nxh5? Rxh5 en la Leningrado.
  - Guía g-londres ampliada (casilla e5, Bxh7+, respuestas a cada plan negro, orden de estudio).
  - Fuentes: base de maestros de Lichess (explorer.lichess.ovh/masters, vía WebFetch) para elegir las variantes; extractos gratuitos de New in Chess de Lakdawala (Opening Repertoire: London System, 2025), de Prado (The London System in 12 Practical Lessons, 2021) y Romero/de Prado (The Agile London System, 2016), que David subió a los archivos del proyecto. Solo jugadas como datos; textos propios.
  - Todas las líneas y trampas comprobadas con Stockfish a profundidad 16 y 18 (ninguna jugada blanca pierde > 60 cp). Test: `node tests/e2e-flows.cjs londres` (subapartados, guía, entrena las 24 líneas en el navegador, trampas).
  - Traducción: «Accelerated London System» salía como «Sistema London Acelerado»; corregido en scripts/opening-names.mjs y en data/openings.json.
  - Pendiente (segunda parte): «Curso del Londres» con lecciones interactivas (formación, jugadas típicas, planes por estructura, respuestas negras, finales, partidas modelo y examen).

- 19-dic (tarde): Sistema Londres a fondo, segunda parte: el «Curso del Sistema Londres».
  - Nueva pestaña **Cursos** en Aperturas (también desde el botón «Curso» de la tarjeta del Londres y desde su guía). Nueve lecciones con los mismos bloques que el temario, en src/content/lessons/londres.js: la formación y el orden de jugadas; b2 y …Db6; la lucha por e5 (…Ad6, …De7, …Axg3); el ataque (Ce5, f4, Stonewall invertido, Ah4/Axf6); golpes tácticos; estructuras y planes de medio juego (…c4, Carlsbad invertida, centro abierto, fianchetto; caballo bueno contra alfil malo); las respuestas negras y cómo contrarrestarlas; partidas modelo (Kovacevic-Fressinet, Anisimov-Mamatov, Carlsen-Anand); repaso final.
  - Las lecciones de un curso llevan `course` en vez de `step`: `COURSES`, `COURSE_LESSONS`, `courseById`, `nextCourseLesson` y `lessonsDone` en src/content/lessons.js. `LESSONS` sigue siendo solo el temario de seis pasos (los contadores de Inicio, Perfil, coach y logros no cuentan el curso). El reproductor (`mountPlayer`, exportado) se monta dentro de Aperturas para las lecciones de curso, y vuelve a «Cursos».
  - Posiciones escritas como jugadas SAN desde el inicio y convertidas a FEN/UCI con un generador (comprueba legalidad y que cada nota cae en su jugada). 13 ejercicios y 7 demostraciones; `node tests/validate-lessons.mjs lon` sin errores ni avisos a profundidad 18.
  - Tests: `node tests/e2e-flows.cjs curso` (entra desde la tarjeta y la guía, juega las 9 lecciones en el navegador, «Volver al curso», el temario sigue en 0 de 54) y `e2e-screens` (pestaña Cursos y una lección en móvil, sin desbordes).

- 19-dic (noche): el Londres con los libros completos que subió David (en /mnt/project-files/): *El Londres en 12 lecciones* de de Prado (en español), el curso *100 Repertoires – London System* (orden 2.Af4, como el nuestro) y *The London System* de Schmuecker (2009; el archivo se llama «Agile London System», pero no lo es).
  - Las 24 líneas coinciden con lo que recomienda de Prado (su índice de variantes) en lo esencial. Tres líneas nuevas (27 en total): w-londres-af5-c6 (…Af5 y …c6: Db3, …Db6 c5, axb3 y b4; de Prado), w-londres-2e6-ad6 (2…e6 y 3…Ad6: Ag3 y transposición; nota con 4.Axd6 Dxd6 5.Dg4!? de 100 Repertoires) y w-londres-chigorin (2…Cc6: c4; 100 Repertoires). Comprobadas con check-repertoire-engine a prof. 18. Guía g-londres actualizada.
  - Curso de 9 a 15 lecciones: lon-10 ideas con h4, lon-11 flanco de dama (c4, Db3, b4-b5, Ca5), lon-12 maniobras de dama, lon-13 finales típicos, lon-14 ejercicios de táctica y lon-15 de teoría y estrategia. Orden en el curso: 1-7, 10-13, 8 (partidas modelo), 14, 15, 9 (repaso final).
  - Ejercicios: los 50 de la lección 12 de de Prado tienen el diagrama como imagen. Se extrajeron con pdfimages, se reconocieron las piezas casilla a casilla (agrupando las 3.200 casillas por su forma y etiquetando cada grupo a mano) y se comprobó cada posición con la jugada del libro y con Stockfish. Se usan 38: 14 como problemas y 24 como preguntas de opción múltiple con distractores que el motor da como claramente peores. Se descartaron 12 (varias jugadas ganan por igual o el motor no confirma la del libro, p. ej. el ejercicio 4 de táctica).
  - Las preguntas del curso ya no tienen siempre la respuesta en primer lugar: el generador coloca la buena en una posición fija por lección y bloque.
  - `node tests/validate-lessons.mjs lon`: 0 errores, 1 aviso (lon-14#3: Axh6 gana, pero Rh2 también es muy buena). `e2e-flows londres curso` (27 líneas y 15 lecciones en el navegador) y `e2e-screens`: OK.

## Cómo se construye
- `bun scripts/build-app.mjs` → dist/index.html (página), dist/local.html (pruebas), dist/web/ (la web para GitHub Pages), dist/engine, dist/data.
- Tests: `node tests/e2e-game.cjs`, `node tests/e2e-mate.cjs [local|db|dbhang]`, `node tests/e2e-flows.cjs [puzzles|lessons|openings|guides|londres|curso|analysis|placement|home|vision|practice d-…]`, `node tests/e2e-flows.cjs alllessons [p3]`, `node tests/e2e-screens.cjs`, `node tests/validate-lessons.mjs [p3] [--fast]`, `node tests/validate-drills.mjs`, `node tests/check-repertoire-engine.mjs [id] [prof]`, `node tests/validate-heisman.mjs [--fast]`, `node tests/e2e-book.cjs [h-… ] [movil]`.
- Sondas: `node scripts/probe.mjs "<fen>" [prof] [multipv]` o `--file posiciones.txt`.
- Publicar: Artifact publish de /home/claude/escaque/dist/index.html con files (engine/*, data/*, src-backup/escaque-src.txt) y capabilities {db:{}, user:{}, sample:{}, downloads:true}. Copia de seguridad del código en `src-backup/escaque-src.txt` (scripts/make-backup.mjs; restaurar con scripts/restore-backup.mjs).

## Ideas para más adelante
- Más prácticas (Vancura, alfil y caballo, finales de dama) y un «modo examen» para Prácticas.
- Estadísticas por apertura más detalladas en la revisión.
