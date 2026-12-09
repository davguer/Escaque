// Escaque como página web normal (GitHub Pages): sirve dist/web bajo /Escaque/ como lo hace Pages
// (sin window.claude) o abre la web publicada, y comprueba que arranca, que Stockfish (WebAssembly)
// calcula, que cargan los problemas, que «Del libro» abre y que la descarga funciona.
// Uso: node tests/e2e-web.cjs                 (local, tras `bun scripts/build-app.mjs`)
//      node tests/e2e-web.cjs https://davguer.github.io/Escaque/
const { chromium } = require('./pw.cjs')
const http = require('http')
const fs = require('fs')
const path = require('path')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = path.join(__dirname, '..', 'shots')
fs.mkdirSync(OUT, { recursive: true })
const ROOT = path.join(__dirname, '..', 'dist', 'web')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.wasm': 'application/wasm', '.json': 'application/json' }

function serve(port) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0])
    if (!p.startsWith('/Escaque/')) {
      res.writeHead(p === '/Escaque' ? 301 : 404, p === '/Escaque' ? { Location: '/Escaque/' } : {})
      return res.end()
    }
    p = p.slice('/Escaque'.length)
    if (p.endsWith('/')) p += 'index.html'
    const f = path.join(ROOT, p)
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404)
      return res.end('not found')
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' })
    res.end(fs.readFileSync(f))
  })
  return new Promise((r) => srv.listen(port, () => r(srv)))
}

;(async () => {
  const remote = process.argv[2]
  const srv = remote ? null : await serve(8160)
  const url = remote || 'http://localhost:8160/Escaque/'
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  const fail = []
  const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FALLO') + ' ' + msg); if (!c) fail.push(msg) }

  await page.goto(url)
  ok(await page.evaluate(() => !window.claude), 'fuera de claude.ai (sin window.claude)')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")', { timeout: 30000 })
  await page.click('button.btn-primary:has-text("Empezar")')
  await sleep(500)
  ok((await page.evaluate(() => window.__escaque.store.mode)) === 'local', 'progreso guardado en el navegador (localStorage)')

  // Stockfish: arranca y calcula una jugada
  const eng = await page.evaluate(async () => {
    const t0 = Date.now()
    const e = await window.__escaque.engines.play()
    return { flavor: window.__escaque.engines.flavor, ms: Date.now() - t0 }
  })
  ok(eng.flavor === 'wasm', `motor Stockfish arrancado (${eng.flavor}, ${eng.ms} ms)`)

  // Partida contra un bot: el bot responde
  await page.click('.nav-btn:has-text("Jugar")')
  await page.click('.bot-card:has-text("Pipo")')
  await page.click('.seg button:has-text("Blancas")')
  await page.click('button.btn-primary:has-text("Jugar")')
  await sleep(800)
  await page.evaluate(() => window.__escaque.app.session.userMove ? null : null)
  const fen0 = await page.evaluate(() => window.__escaque.app.session.fen)
  // e2-e4 haciendo clic en el tablero
  const click = async (sq) => {
    const i = await page.evaluate(() => { const el = document.querySelector('.stage .board-stack .cb'); const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, o: el.dataset.orient } })
    const f = sq.charCodeAt(0) - 97, rk = +sq[1] - 1, s = i.w / 8
    const col = i.o === 'w' ? f : 7 - f, row = i.o === 'w' ? 7 - rk : rk
    await page.mouse.click(i.x + col * s + s / 2, i.y + row * s + s / 2)
  }
  await click('e2'); await sleep(80); await click('e4')
  let answered = false
  for (let t = 0; t < 60 && !answered; t++) {
    await sleep(500)
    answered = await page.evaluate(() => { const s = window.__escaque.app.session; return s.chess.history().length >= 2 })
  }
  ok(answered && fen0, 'el bot contesta a 1.e4')
  await page.screenshot({ path: OUT + '/web-partida.png' })

  // Problemas de táctica (data/puzzles.json)
  const nPuzzles = await page.evaluate(async () => {
    const r = await fetch('data/puzzles.json')
    const j = await r.json()
    return Array.isArray(j) ? j.length : Object.keys(j).length
  })
  ok(nPuzzles > 0, `data/puzzles.json carga (${nPuzzles} entradas)`)

  // Prácticas → Del libro
  await page.evaluate(() => window.__escaque.app.navigate('practice', {}))
  await sleep(600)
  const nBook = await page.evaluate(() => document.querySelectorAll('[data-book]').length)
  ok(nBook > 0, `Prácticas → «Del libro» (${nBook} ejercicios)`)
  if (nBook) {
    await page.click('[data-book]')
    await sleep(600)
    ok(await page.evaluate(() => !!(window.__escaque.bookPage && document.querySelector('.stage .board-stack .cb'))), 'un ejercicio del libro abre con su tablero')
    await page.screenshot({ path: OUT + '/web-libro.png' })
  }

  // Exportar copia (descarga normal del navegador)
  await page.evaluate(() => window.__escaque.app.navigate('profile', { tab: 'settings' }))
  await sleep(500)
  const exp = await page.$('button:has-text("Exportar copia")')
  if (exp) {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), exp.click()])
    ok(!!dl && dl.suggestedFilename() === 'escaque-copia.json', '«Exportar copia» descarga escaque-copia.json')
  } else ok(false, 'botón «Exportar copia» en el perfil')

  ok(errors.length === 0, 'sin errores en la consola' + (errors.length ? ': ' + errors.join(' || ') : ''))
  await browser.close()
  if (srv) srv.close()
  console.log(fail.length ? `\n${fail.length} comprobaciones fallidas` : '\nTodo bien')
  process.exit(fail.length ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
