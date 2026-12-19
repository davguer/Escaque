# Escaque — instrucciones para Claude

Escaque es la app de ajedrez personal de David (estilo chess.com, solo contra bots): partidas contra
bots por Elo, revisión con Stockfish, táctica, lecciones, prácticas, aperturas con guías y entrenador,
coach. Está publicada como página web en GitHub Pages (https://davguer.github.io/Escaque/, se despliega sola al
fusionar en `main`) y como artifact de claude.ai. La app ya funciona: **no se reescribe, se mejora**.

- Artifact: https://claude.ai/artifact/E3nRrLSDZBM9TY7VQ8YAU4 (slug `69aa4951-a89f-4fd5-9d1b-13b520bac50d`, privado).
- Historia, decisiones y comandos: `PROGRESO.md` (léelo antes de un cambio grande y añade una entrada al terminar).

## Idioma y estilo
- Responde a David en español. Toda la interfaz está en español de España.
- Si no estás seguro de un dato de ajedrez (una línea, una regla, una fecha), compruébalo (motor, fuentes) o dilo.

## Estructura
- `src/`: JS sin framework, módulos ES. `src/main.js` (shell, menú, pantalla completa), `src/views/*` (pantallas),
  `src/ui/board.js` (tablero propio), `src/core/*` (store, motor, sonido, chess.js), `src/logic/*`, `src/content/*`
  (lecciones, repertorio y guías de aperturas, prácticas, FAQ, glosario…), `src/styles/*.css`.
- `vendor/chess.mjs`: chess.js compilado (src/chess.ts + node.ts de github.com/jhlywa/chess.js con nuestro
  `vendor/chessjs/pgn.ts`, `bun build chess.ts --format esm --target browser`).
- `data/`: `openings.json` (nombres de aperturas, generado) y `puzzles.json` (problemas de Lichess, generado).
- `engine/`: Stockfish 17.1 (WebAssembly de un hilo + respaldo asm.js). Ver «Motor» abajo.
- `dist/` (no se versiona): lo genera el build.

## Construir y probar
- Build: `bun scripts/build-app.mjs` → `dist/index.html` (página), `dist/publish/index.html` (la página como documento
  completo, la que se publica), `dist/local.html` (para tests), `dist/web/` (la web de GitHub Pages, con engine/ y data/), `dist/engine`, `dist/data`.
  Si no hay bun: `npm i -g bun`.
- Tests (Playwright con Chromium; `tests/pw.cjs` lo busca en el proyecto, en `npm root -g` o en `$PLAYWRIGHT`):
  `node tests/e2e-game.cjs`, `node tests/e2e-mate.cjs [local|db|dbhang]`, `node tests/e2e-drag.cjs`,
  `node tests/e2e-fullscreen.cjs`, `node tests/e2e-flows.cjs [puzzles|lessons|openings|guides|londres|curso|analysis|placement|home|vision|practice d-…]`,
  `node tests/e2e-screens.cjs`, `node tests/validate-repertoire.mjs`, `node tests/check-repertoire-engine.mjs [id] [prof]`,
  `node tests/validate-lessons.mjs`, `node tests/validate-drills.mjs`, `node tests/validate-heisman.mjs [--fast]`,
  `node tests/e2e-book.cjs [h-…] [movil]` (ejercicios del libro de Heisman en Prácticas),
  `node tests/e2e-web.cjs [url]` (la web fuera de claude.ai, local bajo /Escaque/ o la publicada). Las capturas van a `shots/`.
- Antes de publicar: build + los tests que toquen lo cambiado + `e2e-screens` (revisa que no haya desbordes en móvil).

## Motor (engine/)
Los archivos grandes del motor no siempre están en el repositorio. Deben coincidir con estos sha256:
- `stockfish-17.1-lite-single-03e3232.js` 1c8265e52fdaef797684b4979b42c5dcfe0350df3e11a87e48e4ec5f86e0ca5c (está en el repo)
- `stockfish-17.1-lite-single-03e3232.wasm` 7ca31bedd166148931a1cc84dbd8dd9cf001744e9994caf23a3c6ff4988d7086
- `stockfish-17.1-asm-341ff22.js` 3651fc70f951d14fdc90f7497941ab62d59c9e70b967a451a69f92b3a3f377f0
Si faltan: salen del paquete npm `stockfish@17.1.0` (o del zip `escaque-proyecto.zip` que tiene David, carpeta
`engine/`). Comprueba el sha256. Sin ellos el build avisa, la app funciona sin Stockfish y los tests que lo usan fallan.
El artifact publicado ya tiene sus propios archivos del motor: no hace falta volver a subirlos.

## El artifact y window.claude
La app usa capacidades del artifact con `await window.claude.use(nombre)` (todas opcionales, ver `src/core/caps.js`):
`db` + `user` (perfil y partidas en la cuenta; sin ellas, localStorage), `sample` (coach con IA; sin ella, FAQ offline),
`downloads` (exportar). OJO: la base de datos entrega documentos congelados; `src/core/store.js` los clona con `plain()`.
Nunca mutes datos que vengan de la base de datos sin clonarlos.

## Publicar una versión
Web (GitHub Pages): basta con fusionar en `main`; `.github/workflows/pages.yml` construye y despliega `dist/web`.
Después comprueba la web con `node tests/e2e-web.cjs https://davguer.github.io/Escaque/`. Fuera de claude.ai no hay
`window.claude`: el progreso va en localStorage, el coach usa la FAQ offline y las descargas son enlaces normales
(`inClaude` en `src/core/caps.js`).

Artifact de claude.ai:
Con las herramientas de artifacts de claude.ai (si la sesión las tiene): publicar desde archivos al slug de arriba,
en modo parche, con `index.html` ← `dist/publish/index.html` y `src-backup/escaque-src.txt` ← `dist/src-backup/escaque-src.txt`
(genera la copia con `node scripts/make-backup.mjs`). Los demás archivos (engine/, data/) se conservan; súbelos solo si
cambian. Usa como base la versión viva (consúltala antes). Si la sesión no puede publicar, dilo y deja el build listo.

## Convenciones
- Notas de jugadas y textos con jugadas: SAN inglés para las piezas (`Nf3`, `…Bg7`); `coachText()` los muestra en la
  notación elegida. Los nombres de líneas usan letras españolas (C, A, T, D).
- Líneas de repertorio nuevas: comprobadas con `check-repertoire-engine.mjs` (ninguna jugada propia pierde > 60 cp).
- Prácticas: validar con `validate-drills.mjs`; lecciones con `validate-lessons.mjs` (también valida las de los cursos de
  apertura, `src/content/lessons/londres.js`, que llevan `course` en vez de `step` y se ven en Aperturas → Cursos).
- Sin dependencias en tiempo de ejecución fuera de lo permitido por la CSP del artifact (todo va dentro de la página).
