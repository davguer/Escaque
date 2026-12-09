// User delivers checkmate: the game must end at once (bot line, coach end card, result
// modal), be saved and open in the review. Variants: plain, training mode, db mode
// (fake window.claude db with latency), and a db whose writes never answer.
const { chromium } = require('./pw.cjs')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const MODE = process.argv[2] || 'local' // local | training | db | dbhang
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
// minimal fake of the artifact runtime db/user capabilities (in-memory, async)
const FAKE = (hang) => `
(() => {
  // persisted across reloads; snapshots are deep-frozen like the real runtime's
  let data = {}
  try { data = JSON.parse(localStorage.getItem('__fakedb') || '{}') } catch (e) {}
  const persist = () => { try { localStorage.setItem('__fakedb', JSON.stringify(data)) } catch (e) {} }
  const freeze = (o) => { if (o && typeof o === 'object') { Object.freeze(o); for (const k in o) freeze(o[k]) } return o }
  const delay = (v) => new Promise((r) => setTimeout(() => (persist(), r(v)), 40))
  const never = () => new Promise(() => {})
  function doc(path) {
    return {
      id: path.split('/').pop(),
      get: () => { const v = path in data ? freeze(JSON.parse(JSON.stringify(data[path]))) : undefined; return delay({ exists: path in data, data: () => v }) },
      set: (v) => ${hang ? "(path.includes('/games/') ? never() : delay((data[path] = JSON.parse(JSON.stringify(v)), undefined)))" : 'delay((data[path] = JSON.parse(JSON.stringify(v)), undefined))'},
      delete: () => delay(delete data[path]),
      collection: (n) => col(path + '/' + n),
    }
  }
  function col(path, ord) {
    const q = {
      doc: (id) => doc(path + '/' + id),
      orderBy: (k, dir) => col(path, [k, dir]),
      limit: () => q,
      get: () => delay({ docs: Object.keys(data).filter((p) => p.startsWith(path + '/') && p.split('/').length === path.split('/').length + 1).map((p) => { const v = freeze(JSON.parse(JSON.stringify(data[p]))); return { id: p.split('/').pop(), data: () => v } }).sort((a, b) => ord ? (ord[1] === 'desc' ? b.data()[ord[0]] - a.data()[ord[0]] : a.data()[ord[0]] - b.data()[ord[0]]) : 0) }),
    }
    return q
  }
  const db = { doc, collection: col }
  const user = { id: async () => 'u1', isOwner: () => true, canEdit: () => true, me: async () => ({ id: 'u1' }) }
  window.__fakeDb = data
  window.claude = { use: async (n) => (n === 'db' ? db : n === 'user' ? user : null) }
})()
`
;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const srv = await serve(8131, { wasm: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(m.type() + ': ' + m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  if (MODE.startsWith('db')) await page.addInitScript(FAKE(MODE === 'dbhang'))
  await page.goto('http://localhost:8131/local.html')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")')
  await page.click('button.btn-primary:has-text("Empezar")')
  await sleep(600)
  console.log('store mode:', await page.evaluate(() => window.__escaque.store.mode))
  if (MODE.startsWith('db')) {
    // second visit: the profile now comes from the (frozen) database snapshot
    await page.evaluate(async () => { const st = window.__escaque.store; st.activity('lesson'); await st.saveNow() })
    await sleep(300)
    await page.reload()
    await page.waitForFunction(() => window.__escaque && window.__escaque.store.mode === 'db', null, { timeout: 15000 })
    await sleep(500)
    console.log('reloaded, mode db; log frozen:', await page.evaluate(() => Object.isFrozen(Object.values(window.__escaque.store.profile.log || {})[0] || {})))
  }
  // start a normal game, then replace it by one a move before Scholar's mate
  await page.click('.nav-btn:has-text("Jugar")')
  await page.click('.bot-card:has-text("Pipo")')
  await page.click('.seg button:has-text("Blancas")')
  if (MODE === 'training') {
    const t = await page.$('label:has-text("Modo entrenamiento") input, .switch:has-text("entrenamiento") input')
    if (t) await t.check().catch(() => {})
  }
  await page.click('button.btn-primary:has-text("Jugar")')
  await sleep(800)
  await page.evaluate((training) => {
    const a = window.__escaque.app
    const s0 = a.session
    const Ctor = s0.constructor
    s0.dispose()
    a.session = new Ctor({ bot: s0.bot, userColor: 'w', training: training || s0.training, startMoves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6'] })
    a.navigate('play', {})
  }, MODE === 'training')
  await sleep(1200)
  const before = await page.evaluate(() => ({ say: (document.querySelector('.bot-say, .chat-bubble, .bubble') || {}).textContent, training: window.__escaque.app.session.training }))
  console.log('before mate:', before)
  // right click marks a square in red (chess.com style); again removes it; Shift = green
  const sqCenter = async (sq) => page.evaluate((sq) => {
    const el = document.querySelector('.stage .board-stack .cb') || document.querySelector('.cb')
    const r = el.getBoundingClientRect(); const s = r.width / 8
    const f = sq.charCodeAt(0) - 97; const rk = +sq[1] - 1
    const col = el.dataset.orient === 'w' ? f : 7 - f; const row = el.dataset.orient === 'w' ? 7 - rk : rk
    return { x: r.left + col * s + s / 2, y: r.top + row * s + s / 2 }
  }, sq)
  const rclick = async (sq, mods = []) => { const c = await sqCenter(sq); for (const k of mods) await page.keyboard.down(k); await page.mouse.click(c.x, c.y, { button: 'right' }); for (const k of mods) await page.keyboard.up(k); await sleep(80) }
  await rclick('e4'); await rclick('d5'); await rclick('c3', ['Shift'])
  const marks1 = await page.evaluate(() => [...document.querySelectorAll('.sq.mk')].map((e) => getComputedStyle(e, '::after').backgroundColor))
  await page.screenshot({ path: require('path').join(__dirname, '..', 'shots', 'marks.png') })
  await rclick('d5')
  const marks2 = await page.evaluate(() => document.querySelectorAll('.sq.mk').length)
  const circles = await page.evaluate(() => document.querySelectorAll('.cb svg circle').length)
  console.log('marks:', marks1, 'after unmark:', marks2, 'svg circles:', circles)
  if (marks1.length !== 3 || marks2 !== 2 || circles !== 0 || !/235, 97, 80/.test(marks1[0])) { console.log('FAIL marks'); process.exitCode = 1 }
  await clickSquare(page, 'h5')
  await sleep(120)
  await clickSquare(page, 'f7')
  const t0 = Date.now()
  let modal = null
  while (Date.now() - t0 < 6000) {
    modal = await page.$('.modal')
    if (modal) break
    await sleep(100)
  }
  const st = await page.evaluate(() => {
    const s = window.__escaque.app.session
    return { over: s.over, result: s.result, reason: s.reason, saved: s.saved, id: s.id, say: (document.querySelector('.bot-say, .chat-bubble, .bubble') || {}).textContent, modal: (document.querySelector('.modal') || {}).textContent, coachEnd: [...document.querySelectorAll('button')].some((b) => /Revisar partida/.test(b.textContent) && !b.closest('.modal')), marksLeft: document.querySelectorAll('.sq.mk').length }
  })
  console.log('after mate (', Date.now() - t0, 'ms):', JSON.stringify(st))
  await page.screenshot({ path: require('path').join(__dirname, '..', 'shots', 'mate-') + MODE + '.png' })
  const games = await page.evaluate(async () => (await window.__escaque.store.listGames()).map((g) => g.id + ' ' + g.result + ' ' + g.reason))
  console.log('listGames:', games)
  let inDb = true
  if (MODE.startsWith('db')) {
    await sleep(500)
    const docs = await page.evaluate(() => Object.keys(window.__fakeDb))
    console.log('db docs:', docs.join(', '))
    inDb = MODE === 'dbhang' || docs.some((d) => d.endsWith('/games/' + st.id))
  }
  const ok = st.over && modal && st.coachEnd && st.marksLeft === 0 && inDb && games.some((g) => g.startsWith(st.id)) && process.exitCode !== 1
  if (modal) {
    await page.click('.modal button:has-text("Revisar partida")')
    await sleep(2500)
    const rv = await page.evaluate(() => ({ route: location.hash, text: document.querySelector('main, #app')?.textContent.slice(0, 200) }))
    console.log('review:', JSON.stringify(rv))
  }
  console.log('errors:', errors)
  console.log(ok ? 'PASS' : 'FAIL')
  await browser.close()
  srv.close()
  process.exit(ok ? 0 : 1)
})()
