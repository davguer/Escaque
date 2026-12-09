// Full-screen mode: enter/exit on board screens, board size, no overflow, desktop + phone.
const { chromium } = require('./pw.cjs')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = require('path').join(__dirname, '..', 'shots')
require('fs').mkdirSync(OUT, { recursive: true })
;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const srv = await serve(8142, { wasm: true })
  const browser = await chromium.launch()
  const errors = []
  for (const [vw, vh, tag] of [[1440, 900, 'pc'], [1280, 720, 'lap'], [390, 844, 'movil']]) {
    const page = await browser.newPage({ viewport: { width: vw, height: vh }, hasTouch: tag === 'movil' })
    page.on('pageerror', (e) => errors.push(tag + ': ' + e.message))
    await page.goto('http://localhost:8142/local.html')
    await page.waitForSelector('button.btn-primary:has-text("Empezar")')
    await page.click('button.btn-primary:has-text("Empezar")')
    await sleep(500)
    const go = (v, p = {}) => page.evaluate(([v, p]) => window.__escaque.app.navigate(v, p), [v, p])
    const info = () => page.evaluate(() => {
      const cb = document.querySelector('.stage .cb')
      const rail = document.querySelector('.rail')
      const fab = document.querySelector('.fs-fab')
      const tog = document.querySelector('.fs-toggle')
      return {
        board: cb ? Math.round(cb.getBoundingClientRect().width) : null,
        boardBottom: cb ? Math.round(cb.getBoundingClientRect().bottom) : null,
        rail: rail && getComputedStyle(rail).display !== 'none',
        fab: fab && getComputedStyle(fab).display !== 'none',
        toggle: tog && getComputedStyle(tog).display !== 'none',
        overflow: document.documentElement.scrollWidth > innerWidth + 1 || document.querySelector('.main').scrollWidth > innerWidth + 1,
        focus: document.documentElement.classList.contains('focus-mode'),
      }
    })
    for (const [v, p, name] of [['home', {}, 'home'], ['analysis', {}, 'analisis'], ['puzzles', {}, 'tactica'], ['openings', { line: 'w-londres-d5' }, 'apertura'], ['lessons', { id: 'p1-1' }, 'leccion']]) {
      await go(v, p)
      await sleep(1500)
      const before = await info()
      if (!before.board) { console.log(tag, name, 'sin tablero:', JSON.stringify(before)); continue }
      if (tag === 'movil') await page.click('.fs-fab')
      else await page.click('.fs-toggle')
      await sleep(400)
      const after = await info()
      await page.screenshot({ path: `${OUT}/${tag}-${name}-fs.png` })
      await page.keyboard.press('Escape')
      await sleep(300)
      const back = await info()
      console.log(tag, name.padEnd(9), 'normal', before.board, '-> pantalla completa', after.board, '| bottom', after.boardBottom, '/', vh, '| menú', after.rail, '| overflow', after.overflow, '| Esc sale:', !back.focus && back.rail === before.rail)
    }
    // play a game screen in full-screen mode
    await go('play', {})
    await sleep(500)
    await page.click('.bot-card:has-text("Pipo")').catch(() => {})
    await page.click('button.btn-primary:has-text("Jugar")').catch(() => {})
    await sleep(1200)
    await page.keyboard.press('f')
    await sleep(400)
    const g = await info()
    await page.screenshot({ path: `${OUT}/${tag}-partida-fs.png` })
    console.log(tag, 'partida  tecla F ->', JSON.stringify(g))
    // leaving to a screen without a board ends the mode
    await go('home')
    await sleep(1000)
    console.log(tag, 'al ir a Inicio, sigue en pantalla completa:', (await info()).focus)
    await page.close()
  }
  console.log('errors:', errors)
  await browser.close(); srv.close()
})()
