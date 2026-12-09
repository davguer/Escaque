// Drag a piece and measure where its centre is relative to the pointer.
const { chromium } = require('./pw.cjs')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const srv = await serve(8141, { wasm: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://localhost:8141/local.html')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")')
  await page.click('button.btn-primary:has-text("Empezar")')
  await sleep(500)
  await page.click('.nav-btn:has-text("Análisis")')
  await sleep(800)
  const geo = await page.evaluate(() => { const r = document.querySelector('.cb').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width } })
  const c = (sq) => { const f = sq.charCodeAt(0) - 97, rk = +sq[1] - 1, s = geo.w / 8; return { x: geo.x + f * s + s / 2, y: geo.y + (7 - rk) * s + s / 2 } }
  const pieceCentre = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, sel)
  // grab the knight on g1 off-centre (near its top-left corner)
  const g1 = c('g1'); const s = geo.w / 8
  const grab = { x: g1.x - s * 0.35, y: g1.y - s * 0.35 }
  await page.mouse.move(grab.x, grab.y)
  await page.mouse.down()
  await sleep(150)
  const atDown = await pieceCentre('.pc.dragging') || await pieceCentre('.pc.sel, .pc')
  const p1 = await page.evaluate(() => { const e = document.querySelector('.pc.dragging'); return e ? 'dragging' : 'not dragging' })
  console.log('on press:', p1, 'piece centre off by', atDown && Math.round(atDown.x - grab.x), Math.round(atDown.y - grab.y))
  for (const t of ['f3', 'e5', 'h6']) {
    const p = c(t)
    await page.mouse.move(p.x, p.y, { steps: 6 })
    await sleep(80)
    const pc = await pieceCentre('.pc.dragging')
    console.log('over', t, 'piece centre off by', pc ? Math.round(pc.x - p.x) + ',' + Math.round(pc.y - p.y) : 'no dragging piece')
  }
  await page.screenshot({ path: require('path').join(__dirname, '..', 'shots', 'drag.png') })
  const f3 = c('f3'); await page.mouse.move(f3.x, f3.y, { steps: 4 }); await page.mouse.up(); await sleep(300)
  const pcs = () => page.evaluate(() => Object.keys(document.querySelector('.cb').__board.pieces).sort().join(' '))
  console.log('after drag g1-f3, has f3 and no g1:', await page.evaluate(() => { const p = document.querySelector('.cb').__board.pieces; return !!p.f3 && !p.g1 }))
  // click-to-move: e7? it's black's turn in analysis: click e7 then e5
  const e7 = c('e7'), e5 = c('e5')
  await page.mouse.click(e7.x, e7.y); await sleep(200)
  const back = await pieceCentre('.pc.dragging')
  await page.mouse.click(e5.x, e5.y); await sleep(400)
  console.log('click e7 then e5 moved:', await page.evaluate(() => { const p = document.querySelector('.cb').__board.pieces; return !!p.e5 && !p.e7 }), 'dragging left after click:', back)
  // a click on a piece and release: piece must go back to its square exactly
  const d2 = c('d2'); await page.mouse.move(d2.x + 20, d2.y + 20); await page.mouse.down(); await sleep(100); await page.mouse.up(); await sleep(400)
  const pc = await page.evaluate(() => { const e = document.querySelector('.cb').__board.pieces.d2; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cls: e.className } })
  console.log('d2 after click: off by', Math.round(pc.x - d2.x), Math.round(pc.y - d2.y), pc.cls)
  console.log('errors:', errors)
  await browser.close(); srv.close()
})()
