// Build dist/: index.html (artifact page content), local.html (full
// document for local testing) plus engine and data files, and dist/web/
// (the app as a normal website for GitHub Pages).
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs'

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')
const DIST = ROOT + '/dist'
mkdirSync(DIST + '/engine', { recursive: true })
mkdirSync(DIST + '/data', { recursive: true })

const res = await Bun.build({
  entrypoints: [ROOT + '/src/main.js'],
  format: 'iife',
  minify: process.argv.includes('--dev') ? false : true,
  target: 'browser',
  sourcemap: 'none',
})
if (!res.success) {
  for (const l of res.logs) console.error(l)
  process.exit(1)
}
let js = await res.outputs[0].text()
js = js.replace(/<\/script/gi, '<\\/script')

const css = ['base', 'layout', 'board', 'components', 'views', 'pieces'].map((f) => readFileSync(`${ROOT}/src/styles/${f}.css`, 'utf8')).join('\n')

const FONTS = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Zilla+Slab:wght@600;700&display=swap'

const content = `<title>Escaque</title>
<meta name="claude:search" content="Escuela de ajedrez personal al estilo de chess.com: partidas contra bots de distinto Elo, revisión de partidas con Stockfish, problemas de táctica, lecciones, prácticas y repertorio de aperturas con entrenador. Tablero verde y crema con modo de pantalla completa. Juego de ajedrez, entrenador de ajedrez.">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Escuela de ajedrez personal: bots por Elo, revisión de partidas, táctica, lecciones y coach.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>
${css}
.boot{display:grid;place-items:center;height:100%;font-family:var(--font-display);font-size:1.4rem;color:var(--fg-2)}
</style>
<div id="app"><div class="boot">Preparando el tablero…</div></div>
<script>
${js}
</script>
`
writeFileSync(DIST + '/index.html', content)
// the same page wrapped as a whole document (what the artifact serves; publish this one)
const SKELETON = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n'
mkdirSync(DIST + '/publish', { recursive: true })
writeFileSync(DIST + '/publish/index.html', SKELETON + content + '</body></html>\n')

const local = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>
${content}
</body></html>`
writeFileSync(DIST + '/local.html', local)

for (const f of ['stockfish-17.1-lite-single-03e3232.js', 'stockfish-17.1-lite-single-03e3232.wasm', 'stockfish-17.1-asm-341ff22.js']) {
  if (existsSync(DIST + '/engine/' + f)) continue
  if (existsSync(ROOT + '/engine/' + f)) copyFileSync(ROOT + '/engine/' + f, DIST + '/engine/' + f)
  else console.warn('falta el motor:', f, '(la app funciona, pero sin Stockfish en local)')
}
copyFileSync(ROOT + '/data/puzzles.json', DIST + '/data/puzzles.json')
copyFileSync(ROOT + '/data/openings.json', DIST + '/data/openings.json')

// dist/web: the app as a normal website (GitHub Pages). Same page, plus engine/ and data/ next to it.
const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Crect width='8' height='8' fill='%23ebecd0'/%3E%3Cpath d='M0 0h4v4H0zM4 4h4v4H4z' fill='%23739552'/%3E%3C/svg%3E"
const web = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#739552"><link rel="icon" href="${ICON}"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>
${content}
</body></html>`
for (const d of ['engine', 'data']) mkdirSync(DIST + '/web/' + d, { recursive: true })
writeFileSync(DIST + '/web/index.html', web)
writeFileSync(DIST + '/web/.nojekyll', '')
for (const d of ['engine', 'data'])
  for (const f of readdirSync(DIST + '/' + d)) copyFileSync(`${DIST}/${d}/${f}`, `${DIST}/web/${d}/${f}`)
console.log('index.html', (content.length / 1024).toFixed(0) + ' KB', '· js', (js.length / 1024).toFixed(0) + ' KB', '· css', (css.length / 1024).toFixed(0) + ' KB')
