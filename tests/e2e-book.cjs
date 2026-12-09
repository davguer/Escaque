// Prácticas → «Del libro» (Heisman, Everyone's 2nd Chess Book, 2.1 y 2.2): opens every
// exercise and solves it through the page hooks by clicking on the board.
// Usage: node tests/e2e-book.cjs [h-maze-a h-iq …] [movil]
const { chromium } = require('./pw.cjs')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = require('path').join(__dirname, '..', 'shots')
require('fs').mkdirSync(OUT, { recursive: true })
const args = process.argv.slice(2)
const MOBILE = args.includes('movil')
const only = args.filter((a) => a.startsWith('h-'))

async function clickSquare(page, sq) {
  const info = await page.evaluate(() => {
    const el = document.querySelector('.stage .board-stack .cb')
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
async function move(page, from, to) {
  await clickSquare(page, from)
  await sleep(40)
  await clickSquare(page, to)
  await sleep(120)
}
const hook = (page) => page.evaluate(() => {
  const b = window.__escaque.bookPage
  if (!b) return null
  const o = {}
  for (const k of ['id', 'kind', 'info', 'path', 'at', 'route', 'cur', 'i', 'order', 'forb', 'mates']) o[k] = b[k]
  return JSON.parse(JSON.stringify(o))
})
const resultTxt = (page) => page.evaluate(() => (document.querySelector('.drill-result') || {}).textContent || '')

;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const srv = await serve(8151, { wasm: true })
  const browser = await chromium.launch()
  const page = await browser.newPage(MOBILE ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')))
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  await page.goto('http://localhost:8151/local.html')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")')
  await page.click('button.btn-primary:has-text("Empezar")')
  await sleep(500)
  await page.evaluate(() => window.__escaque.app.navigate('practice', {}))
  await sleep(600)
  const sec = await page.$('[data-book="h-hunt"]')
  if (!sec) throw new Error('no hay sección del libro en Prácticas')
  await sec.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}/90-book-list${MOBILE ? '-movil' : ''}.png` })
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-book]')].map((b) => b.dataset.book))
  let fails = 0
  for (const id of only.length ? only : ids) {
    await page.click(`[data-book="${id}"]`).catch(async () => {
      await page.evaluate(() => window.__escaque.app.navigate('practice', {}))
      await sleep(400)
      await page.click(`[data-book="${id}"]`)
    })
    await sleep(500)
    let hk = await hook(page)
    const t0 = Date.now()
    if (hk.kind === 'hunt') {
      const routes = [...new Set(hk.info.paths.map((p) => p.join('-')))]
      const n = id.startsWith('h-obst') && id !== 'h-obst-3' ? routes.length : 1
      for (let k = 0; k < n; k++) {
        let at = (await hook(page)).at
        for (const sq of routes[k].split('-')) {
          await move(page, at, sq)
          at = sq
        }
        await sleep(1100)
      }
    } else if (hk.kind === 'random') {
      const rounds = await page.evaluate(() => 10)
      for (let k = 0; k < rounds; k++) {
        hk = await hook(page)
        let at = hk.at
        for (const sq of hk.route) {
          await move(page, at, sq)
          at = sq
        }
        await sleep(800)
      }
    } else if (hk.kind === 'field') {
      for (let k = 0; k < 8; k++) {
        hk = await hook(page)
        if (k === 0) {
          const wrong = 'abcdefgh'.split('').map((f) => f + '1').concat('abcdefgh'.split('').map((f) => f + '8')).find((s) => !hk.cur.dests.includes(s) && s !== hk.cur.sq)
          await clickSquare(page, wrong)
        }
        for (const sq of hk.cur.dests) {
          await clickSquare(page, sq)
          await sleep(30)
        }
        if (k === 0) await page.screenshot({ path: `${OUT}/91-book-field.png` })
        await sleep(950)
      }
    } else if (hk.kind === 'tour') {
      // one illegal try (a pawn square), then the whole tour
      while (true) {
        hk = await hook(page)
        if (hk.i >= hk.order.length || !hk.route) break
        let at = hk.at
        for (const sq of hk.route) {
          await move(page, at, sq)
          at = sq
        }
        if (hk.i === 10) await page.screenshot({ path: `${OUT}/92-book-iq.png` })
      }
    } else if (hk.kind === 'mateSq') {
      const free = await page.evaluate(() => {
        const b = document.querySelector('.stage .cb').__board
        return ['a8', 'b8', 'a7', 'h8', 'a6'].find((s) => !b.map[s])
      })
      await clickSquare(page, free)
      await sleep(200)
      for (const sq of hk.mates) {
        await clickSquare(page, sq)
        await sleep(150)
      }
    } else if (hk.kind === 'ladder') {
      for (let k = 0; k < 5; k++) {
        const m = await page.evaluate(() => {
          const c = window.__escaque.bookPage.chess
          const line = ['Rh4+', 'Kb5', 'Rg5+', 'Kc6', 'Rh6+', 'Kd7', 'Rg7+', 'Ke8', 'Rh8#']
          const san = line[c.history().length]
          const mv = c.moves({ verbose: true }).find((x) => x.san === san)
          return mv && { from: mv.from, to: mv.to }
        })
        if (!m) break
        await move(page, m.from, m.to)
        await sleep(900)
      }
    } else if (hk.kind === 'engine') {
      while (Date.now() - t0 < 120000) {
        if (await page.$('.drill-result')) break
        const fen = await page.evaluate(() => {
          const b = document.querySelector('.stage .cb').__board
          return b.movable.color ? b.fen : null
        })
        if (!fen) { await sleep(200); continue }
        const best = await page.evaluate(async (fen) => {
          const eng = await window.__escaque.engines.analysis()
          const r = await eng.search({ fen, depth: 16 })
          return r.bestmove
        }, fen)
        await move(page, best.slice(0, 2), best.slice(2, 4))
        await sleep(500)
      }
    }
    await sleep(500)
    const r = await page.evaluate((id) => window.__escaque.store.profile.book[id], id)
    await page.screenshot({ path: `${OUT}/93-book-${id}${MOBILE ? '-movil' : ''}.png` })
    const txt = (await resultTxt(page)).replace(/\s+/g, ' ').slice(0, 140)
    console.log(`${r && r.done ? 'ok  ' : 'FAIL'} ${id}: ${JSON.stringify(r)} · ${txt} · ${((Date.now() - t0) / 1000).toFixed(0)}s`)
    if (!r || !r.done) fails++
    await page.evaluate(() => window.__escaque.app.navigate('practice', {}))
    await sleep(400)
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
  if (overflow) { console.log('FAIL desborde horizontal'); fails++ }
  await page.screenshot({ path: `${OUT}/94-book-list-after${MOBILE ? '-movil' : ''}.png`, fullPage: false })
  if (errors.length) console.log('errores:\n' + errors.join('\n'))
  await browser.close()
  srv.close && srv.close()
  console.log(fails || errors.length ? `\n${fails} fallos, ${errors.length} errores` : '\nTodo correcto')
  process.exit(fails || errors.length ? 1 : 0)
})()
