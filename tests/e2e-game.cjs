const { chromium } = require('./pw.cjs')
const OUT = require('path').join(__dirname, '..', 'shots')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function clickSquare(page, sq) {
  const info = await page.evaluate(() => {
    const el = document.querySelector('.stage .board-stack .cb') || document.querySelector('.cb')
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, o: el.dataset.orient }
  })
  const f = sq.charCodeAt(0) - 97
  const r = parseInt(sq[1], 10) - 1
  const col = info.o === 'w' ? f : 7 - f
  const row = info.o === 'w' ? 7 - r : r
  const s = info.w / 8
  await page.mouse.click(info.x + col * s + s / 2, info.y + row * s + s / 2)
}
;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const wasm = process.argv[2] !== 'nowasm'
  const srv = await serve(8125, { wasm })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(m.type() + ': ' + m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')))
  await page.goto('http://localhost:8125/local.html')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")')
  await page.click('button.btn-primary:has-text("Empezar")')
  await sleep(500)
  await page.screenshot({ path: OUT + '/10-home.png' })
  await page.click('.nav-btn:has-text("Jugar")')
  await page.click('.bot-card:has-text("Pipo")')
  await page.click('.seg button:has-text("Blancas")')
  await page.click('button.btn-primary:has-text("Jugar")')
  await sleep(800)
  let moves = 0
  const t0 = Date.now()
  while (moves < 30 && Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => {
      const s = window.__escaque.app.session
      if (!s) return { none: true }
      return { over: s.over, user: s.userToMove, thinking: s.thinking, fen: s.fen, moves: s.chess.moves({ verbose: true }).map((m) => ({ from: m.from, to: m.to, cap: !!m.captured, promo: !!m.promotion, san: m.san })) }
    })
    if (st.none || st.over) break
    if (!st.user || st.thinking) { await sleep(300); continue }
    const caps = st.moves.filter((m) => m.cap)
    const pool = caps.length && Math.random() < 0.7 ? caps : st.moves
    const m = pool[Math.floor(Math.random() * pool.length)]
    await clickSquare(page, m.from)
    await sleep(80)
    await clickSquare(page, m.to)
    if (m.promo) { await sleep(200); const b = await page.$('.promo-choice'); if (b) await b.click() }
    moves++
    await sleep(350)
    if (moves === 6) await page.screenshot({ path: OUT + '/11-game.png' })
  }
  await sleep(2500)
  await page.screenshot({ path: OUT + '/12-game-late.png' })
  const over = await page.evaluate(() => window.__escaque.app.session && window.__escaque.app.session.over)
  console.log('moves played:', moves, 'over:', over)
  if (!over) {
    await page.click('button[title="Abandonar"]')
    await sleep(300)
    await page.click('.modal button:has-text("Abandonar")')
    await sleep(800)
  }
  await page.screenshot({ path: OUT + '/13-result.png' })
  await page.click('.modal button:has-text("Revisar partida")')
  const ta = Date.now()
  // self-review while the engine works: pick a move and a reason
  await page.waitForSelector('.self-review .self-moves .self-move', { timeout: 20000 })
  const chips = await page.$$('.self-review .self-moves .self-move')
  await chips[Math.min(4, chips.length - 2)].click()
  await sleep(300)
  await page.click('.self-review .self-reasons .self-move')
  await sleep(300)
  await page.screenshot({ path: OUT + '/13b-self-review.png' })
  await page.waitForSelector('.acc-box', { timeout: 300000 })
  console.log('analysis time', ((Date.now() - ta) / 1000).toFixed(1), 's')
  await sleep(500)
  const verdict = await page.$('.self-verdict')
  console.log('self-review verdict:', verdict ? (await verdict.textContent()).replace(/\s+/g, ' ').slice(0, 220) : 'MISSING')
  await page.screenshot({ path: OUT + '/14-review-report.png' })
  await page.click('button:has-text("Empezar revisión")')
  await sleep(800)
  await page.screenshot({ path: OUT + '/15-review-moves.png' })
  const counts = await page.evaluate(() => [...document.querySelectorAll('.cls-table .n')].map((x) => x.textContent).join(','))
  console.log('engine:', await page.textContent('.rail-status'))
  console.log(errors.join('\n') || 'no console errors')
  await browser.close()
  srv.close()
})().catch((e) => { console.error('TEST FAILED', e); process.exit(1) })
