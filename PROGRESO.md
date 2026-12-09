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

## Cómo se construye
- `bun scripts/build-app.mjs` → dist/index.html (página), dist/local.html (pruebas), dist/engine, dist/data.
- Tests: `node tests/e2e-game.cjs`, `node tests/e2e-mate.cjs [local|db|dbhang]`, `node tests/e2e-flows.cjs [puzzles|lessons|openings|guides|analysis|placement|home|vision|practice d-…]`, `node tests/e2e-flows.cjs alllessons [p3]`, `node tests/e2e-screens.cjs`, `node tests/validate-lessons.mjs [p3] [--fast]`, `node tests/validate-drills.mjs`, `node tests/check-repertoire-engine.mjs [id] [prof]`.
- Sondas: `node scripts/probe.mjs "<fen>" [prof] [multipv]` o `--file posiciones.txt`.
- Publicar: Artifact publish de /home/claude/escaque/dist/index.html con files (engine/*, data/*, src-backup/escaque-src.txt) y capabilities {db:{}, user:{}, sample:{}, downloads:true}. Copia de seguridad del código en `src-backup/escaque-src.txt` (scripts/make-backup.mjs; restaurar con scripts/restore-backup.mjs).

## Ideas para más adelante
- Más prácticas (Vancura, alfil y caballo, finales de dama) y un «modo examen» para Prácticas.
- Estadísticas por apertura más detalladas en la revisión.
