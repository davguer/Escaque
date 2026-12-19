// End-to-end flows in headless Chromium: puzzles (rated, rush, cycles), lessons of every page type,
// opening trainer and the analysis board (PGN import + review). Solves exercises through test hooks.
const { chromium } = require('./pw.cjs')
const OUT = require('path').join(__dirname, '..', 'shots')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PROMO = { q: 'Dama', n: 'Caballo', r: 'Torre', b: 'Alfil' }
const only = process.argv.slice(2)
const want = (k) => !only.length || only.includes(k)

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
async function playUci(page, uci) {
  await clickSquare(page, uci.slice(0, 2))
  await sleep(60)
  await clickSquare(page, uci.slice(2, 4))
  if (uci.length > 4) {
    await sleep(150)
    const b = await page.$(`.promo-choice[aria-label="${PROMO[uci[4]]}"]`)
    if (b) await b.click()
  }
}
async function solveRunner(page, timeout = 30000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const st = await page.evaluate(() => {
      const r = window.__escaque.runner
      if (!r || !r.p || !r.chess) return { none: true }
      return { solved: r.solved, exp: r.p.moves[r.idx], turn: r.chess.turn(), color: r.playerColor, movable: !!r.board.movable.color }
    })
    if (st.none) { await sleep(200); continue }
    if (st.solved) return true
    if (st.turn !== st.color || !st.exp || !st.movable) { await sleep(150); continue }
    await playUci(page, st.exp)
    await sleep(500)
  }
  return false
}
async function visible(page, sel) {
  const el = await page.$(sel)
  return !!(el && (await el.isVisible()))
}
async function clickBtn(page, text) {
  await page.click(`button:visible:has-text("${text}")`)
}

// ---------------------------------------------------------------- lessons ----
function starMoves(piece, from, blockers) {
  const f = from.charCodeAt(0) - 97
  const r = +from[1] - 1
  const out = []
  const sq = (x, y) => String.fromCharCode(97 + x) + (y + 1)
  const inb = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8
  const slide = (dirs, one) => {
    for (const [dx, dy] of dirs) {
      let x = f + dx
      let y = r + dy
      while (inb(x, y)) {
        out.push(sq(x, y))
        if (blockers[sq(x, y)] || one) break
        x += dx
        y += dy
      }
    }
  }
  const R = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const B = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  if (piece === 'R') slide(R)
  else if (piece === 'B') slide(B)
  else if (piece === 'Q') slide([...R, ...B])
  else if (piece === 'K') slide([...R, ...B], true)
  else if (piece === 'N') {
    for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (inb(f + dx, r + dy)) out.push(sq(f + dx, r + dy))
  } else if (piece === 'P') {
    if (inb(f, r + 1) && !blockers[sq(f, r + 1)]) out.push(sq(f, r + 1))
    if (r === 1 && !blockers[sq(f, 2)] && !blockers[sq(f, 3)]) out.push(sq(f, 3))
    for (const dx of [-1, 1]) if (inb(f + dx, r + 1) && blockers[sq(f + dx, r + 1)]) out.push(sq(f + dx, r + 1))
  }
  return out
}
function bfsFirstStep(piece, from, stars, blockers) {
  const prev = { [from]: null }
  const q = [from]
  while (q.length) {
    const s = q.shift()
    if (stars.includes(s) && s !== from) {
      let cur = s
      while (prev[cur] !== from) cur = prev[cur]
      return cur
    }
    for (const n of starMoves(piece, s, blockers)) if (!(n in prev)) { prev[n] = s; q.push(n) }
  }
  return null
}

async function lessonPageAct(page) {
  const lp = await page.evaluate(() => window.__escaque.lessonPage || null)
  if (!lp) return 'wait'
  if (await visible(page, '.lesson-end')) return 'end'
  switch (lp.t) {
    case 'text':
    case 'board':
      await clickBtn(page, 'Continuar')
      return 'ok'
    case 'demo':
      await clickBtn(page, 'Siguiente jugada')
      await sleep(250)
      await clickBtn(page, 'Continuar la lección')
      return 'ok'
    case 'quiz': {
      const opts = await page.$$('.quiz-opt')
      await opts[lp.answer].click()
      await sleep(200)
      await clickBtn(page, 'Continuar')
      return 'ok'
    }
    case 'click':
      await clickSquare(page, lp.answer[0])
      await sleep(250)
      await clickBtn(page, 'Continuar')
      return 'ok'
    case 'stars': {
      for (let k = 0; k < 40; k++) {
        const st = await page.evaluate(() => {
          const b = document.querySelector('.stage .cb').__board
          const blockers = {}
          let pos = null
          for (const sq in b.map) {
            if (b.map[sq][0] === 'w') pos = sq
            else blockers[sq] = true
          }
          return { pos, blockers, stars: b.circles.filter((c) => c.shape === 'star').map((c) => c.sq) }
        })
        if (!st.stars.length) break
        const step = bfsFirstStep(lp.piece, st.pos, st.stars, st.blockers)
        if (!step) throw new Error('no path to stars from ' + st.pos)
        await playUci(page, st.pos + step)
        await sleep(260)
      }
      await clickBtn(page, 'Continuar')
      return 'ok'
    }
    case 'puzzle':
    case 'lpuzzle': {
      const ok = await solveRunner(page)
      if (!ok) throw new Error('puzzle page not solved')
      await sleep(200)
      await clickBtn(page, 'Continuar')
      return 'ok'
    }
    case 'play': {
      const userColor = lp.fen.split(' ')[1]
      const t0 = Date.now()
      while (Date.now() - t0 < 180000) {
        if (await visible(page, 'button:has-text("Saltar")')) throw new Error('play page failed: ' + (await page.textContent('.lesson-side')))
        if (await visible(page, '.lesson-side button:has-text("Continuar")')) break
        const fen = await page.evaluate(() => {
          const b = document.querySelector('.stage .cb').__board
          return b.movable.color ? b.fen : null
        })
        if (!fen || fen.split(' ')[1] !== userColor) { await sleep(200); continue }
        const best = await page.evaluate(async ({ fen, goal }) => {
          const eng = await window.__escaque.engines.analysis()
          // like a human with a clear goal: promote as soon as it is safe
          if (goal === 'promote' || goal === 'win') {
            const promos = window.__escaque.legalPromotions ? window.__escaque.legalPromotions(fen) : []
            if (promos.length) {
              const r = await eng.search({ fen, depth: 14, searchmoves: promos })
              const l = r.lines && r.lines[0]
              if (l && l.score && (l.score.mate > 0 || l.score.cp >= 300)) return r.bestmove
            }
            if (goal === 'promote') {
              const pushes = window.__escaque.legalPawnPushes(fen)
              if (pushes.length) {
                const r = await eng.search({ fen, depth: 18, searchmoves: pushes })
                const l = r.lines && r.lines[0]
                if (l && l.score && (l.score.mate > 0 || l.score.cp >= 400)) return r.bestmove
              }
            }
          }
          const g = window.__escaque.engineGame
          const moves = g ? g.chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || '')) : []
          const r = g ? await eng.search({ fen: g.fen0, moves, depth: 16 }) : await eng.search({ fen, depth: 16 })
          return r.bestmove
        }, { fen, goal: lp.goal })
        await playUci(page, best)
        await sleep(400)
      }
      await clickBtn(page, 'Continuar')
      return 'ok'
    }
    case 'candidates': {
      const picks = await page.evaluate(() => {
        const b = document.querySelector('.stage .cb').__board
        const out = []
        for (const [from, tos] of b.movable.dests) for (const to of tos) if (out.length < 3) out.push(from + to)
        return out
      })
      for (const u of picks) { await playUci(page, u); await sleep(250) }
      await page.waitForSelector('.lesson-side button:has-text("Continuar")', { timeout: 60000 })
      await clickBtn(page, 'Continuar')
      return 'ok'
    }
  }
  throw new Error('unknown page type ' + lp.t)
}

async function runLesson(page, id, shotEvery = false, view = 'lessons') {
  await page.evaluate(({ id, view }) => window.__escaque.app.navigate(view, { lesson: id }), { id, view })
  await sleep(600)
  const t0 = Date.now()
  let pages = 0
  const seen = new Set()
  while (Date.now() - t0 < 400000) {
    const lp = await page.evaluate(() => window.__escaque.lessonPage || null)
    if (await visible(page, '.lesson-end')) break
    if (lp && shotEvery && !seen.has(lp.t)) {
      seen.add(lp.t)
      await sleep(300)
      await page.screenshot({ path: `${OUT}/50-lesson-${id}-${lp.t}.png` })
    }
    const r = await lessonPageAct(page)
    if (r === 'wait') { await sleep(300); continue }
    pages++
    await sleep(350)
  }
  const done = await page.evaluate((id) => window.__escaque.store.profile.lessons[id], id)
  console.log(`lesson ${id}: pages=${pages} done=${JSON.stringify(done)} ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  if (!done || !done.done) throw new Error('lesson not completed: ' + id)
}

;(async () => {
  const { serve } = await import(require('path').join(__dirname, 'serve.mjs'))
  const srv = await serve(8127, { wasm: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(m.type() + ': ' + m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')))
  await page.goto('http://localhost:8127/local.html')
  await page.waitForSelector('button.btn-primary:has-text("Empezar")')

  if (only.includes('placement')) {
    // onboarding with the placement test: solve some problems, give up on others
    await page.click('button:has-text("Hacer la prueba de nivel")')
    await page.waitForSelector('.placement .stage .cb', { timeout: 20000 })
    await sleep(800)
    await page.screenshot({ path: OUT + '/40-placement.png' })
    for (let k = 0; k < 10; k++) {
      if (k % 3 === 2) {
        await sleep(700)
        await clickBtn(page, 'No lo sé')
      } else {
        const ok = await solveRunner(page)
        if (!ok) throw new Error('placement puzzle not solved')
      }
      await page.waitForSelector('button:visible:has-text("Siguiente"), button:visible:has-text("Ver el resultado")', { timeout: 20000 })
      if (k === 9) await clickBtn(page, 'Ver el resultado')
      else await clickBtn(page, 'Siguiente')
      await sleep(500)
    }
    await page.waitForSelector('.placement-result')
    await page.screenshot({ path: OUT + '/41-placement-result.png' })
    console.log('placement:', (await page.textContent('.placement-result')).replace(/\s+/g, ' ').slice(0, 260))
    await clickBtn(page, 'Aplicar y empezar')
    await sleep(600)
    const pr = await page.evaluate(() => ({ placement: window.__escaque.store.profile.placement, ratings: window.__escaque.store.profile.ratings, step: window.__escaque.store.profile.startStep, onboarded: window.__escaque.store.profile.onboarded }))
    console.log('placement applied:', JSON.stringify({ placement: pr.placement, bot: pr.ratings.bot.r, puzzle: pr.ratings.puzzle.r, step: pr.step, onboarded: pr.onboarded }))
    // methods modal
    await clickBtn(page, 'Cómo trabajamos')
    await sleep(300)
    await page.click('details.method:nth-of-type(2) summary')
    await sleep(200)
    await page.screenshot({ path: OUT + '/42-methods.png' })
    await page.keyboard.press('Escape')
    await sleep(200)
    // offline coach chat (no Claude here): suggestions + FAQ answers
    await clickBtn(page, 'Pregúntale a tu coach')
    await sleep(300)
    await page.click('.chat-suggest button:has-text("perder piezas")')
    await sleep(300)
    await page.fill('#coach-input', '¿Qué es la oposición?')
    await page.keyboard.press('Enter')
    await sleep(400)
    await page.screenshot({ path: OUT + '/43-coach-offline.png' })
    const msgs = await page.evaluate(() => [...document.querySelectorAll('.chat .msg.ai')].map((m) => m.textContent.slice(0, 80)))
    console.log('offline coach answers:', JSON.stringify(msgs))
    await page.keyboard.press('Escape')
  } else {
    await page.click('button.btn-primary:has-text("Empezar")')
  }
  await sleep(400)

  if (want('puzzles')) {
    await page.click('.nav-btn:has-text("Táctica")')
    await page.waitForSelector('.stage .cb', { timeout: 20000 })
    const r0 = await page.evaluate(() => window.__escaque.store.profile.ratings.puzzle.r)
    for (let k = 0; k < 3; k++) {
      const ok = await solveRunner(page)
      if (!ok) throw new Error('rated puzzle not solved')
      await sleep(300)
      if (k === 0) await page.screenshot({ path: OUT + '/51-puzzle-solved.png' })
      await clickBtn(page, 'Siguiente')
      await sleep(900)
    }
    // a wrong move on purpose, then the solution
    await sleep(800)
    const wrong = await page.evaluate(() => {
      const r = window.__escaque.runner
      const exp = r.p.moves[r.idx]
      for (const [from, tos] of r.board.movable.dests) for (const to of tos) if (from + to !== exp.slice(0, 4)) return from + to
    })
    await playUci(page, wrong)
    await sleep(900)
    await page.screenshot({ path: OUT + '/52-puzzle-wrong.png' })
    await clickBtn(page, 'Ver solución')
    await sleep(3500)
    const r1 = await page.evaluate(() => ({ r: window.__escaque.store.profile.ratings.puzzle.r, solved: window.__escaque.store.profile.puzzles.solved, failed: window.__escaque.store.profile.puzzles.failed, srs: Object.keys(window.__escaque.store.profile.puzzles.srs || {}).length }))
    console.log('puzzle rating', r0, '->', JSON.stringify(r1))

    // rush
    await page.click('.seg button:has-text("Contrarreloj")')
    await sleep(300)
    await clickBtn(page, '3 minutos')
    await sleep(1200)
    // rush loads the next problem by itself after each solve: count the score instead
    const tr = Date.now()
    while (Date.now() - tr < 60000) {
      const sc = await page.evaluate(() => +document.querySelector('.stage .side .stat .v').textContent)
      if (sc >= 4) break
      const st = await page.evaluate(() => {
        const r = window.__escaque.runner
        return r && r.p && r.chess ? { exp: r.p.moves[r.idx], turn: r.chess.turn(), color: r.playerColor, movable: !!r.board.movable.color } : null
      })
      if (!st || st.turn !== st.color || !st.exp || !st.movable) { await sleep(120); continue }
      await playUci(page, st.exp)
      await sleep(250)
    }
    await page.screenshot({ path: OUT + '/53-rush.png' })
    console.log('rush score text:', (await page.textContent('.stage .side')).replace(/\s+/g, ' ').slice(0, 120))

    // cycles
    await page.click('.nav-btn:has-text("Táctica")')
    await sleep(300)
    await page.click('.seg button:has-text("Ciclos")')
    await sleep(300)
    await clickBtn(page, 'Nuevo bloque de 25')
    await sleep(500)
    await page.screenshot({ path: OUT + '/54-cycle-set.png' })
    await clickBtn(page, 'Empezar primer ciclo')
    await sleep(1000)
    for (let k = 0; k < 2; k++) {
      const ok = await solveRunner(page)
      if (!ok) throw new Error('cycle puzzle not solved')
      await sleep(1200)
    }
    await page.screenshot({ path: OUT + '/55-cycle-run.png' })
    await page.click('.nav-btn:has-text("Táctica")')
    await sleep(300)
    await page.click('.seg button:has-text("Ciclos")')
    await sleep(300)
    console.log('cycles view:', (await page.textContent('.view')).replace(/\s+/g, ' ').slice(0, 400))
  }

  if (only.includes('home')) {
    await page.click('.nav-btn:has-text("Inicio")')
    await page.waitForSelector('.card.daily .mini-board', { timeout: 20000 })
    await sleep(400)
    await page.screenshot({ path: OUT + '/80-home-week-daily.png', fullPage: true })
    await page.click('.card.daily button:has-text("Resolver")')
    await page.waitForSelector('.stage .cb', { timeout: 20000 })
    await sleep(600)
    const status = await page.textContent('.stage .side')
    console.log('daily status:', status.replace(/\s+/g, ' ').slice(0, 120))
    const ok = await solveRunner(page)
    if (!ok) throw new Error('daily puzzle not solved')
    await sleep(500)
    const dd = await page.evaluate(() => window.__escaque.store.profile.daily)
    console.log('daily state:', JSON.stringify({ id: dd.dailyPuzzle, done: dd.dailyDone, ok: dd.dailyOk }))
    await page.click('.nav-btn:has-text("Inicio")')
    await sleep(800)
    await page.screenshot({ path: OUT + '/81-home-after-daily.png' })
    await page.click('.nav-btn:has-text("Táctica")')
    await sleep(400)
    await page.click('.seg button:has-text("Por temas")')
    await sleep(500)
    await page.screenshot({ path: OUT + '/82-themes-desc.png' })
    await page.click('.theme-card:has-text("Clavada")')
    await sleep(800)
    await page.screenshot({ path: OUT + '/83-theme-run.png' })
    console.log('achievements:', JSON.stringify(Object.keys(await page.evaluate(() => window.__escaque.store.profile.achievements))))
  }

  if (only.includes('vision')) {
    await page.evaluate(() => window.__escaque.app.navigate('practice', { vision: 'b' }))
    await sleep(500)
    await clickBtn(page, 'Empezar')
    await sleep(300)
    const t0 = Date.now()
    let hits = 0
    while (Date.now() - t0 < 12000) {
      const t = await page.evaluate(() => window.__escaque.visionPage.target)
      await clickSquare(page, t)
      hits++
      await sleep(250)
    }
    await page.screenshot({ path: OUT + '/85-vision-running.png' })
    await page.waitForSelector('button:visible:has-text("Otra vez")', { timeout: 40000 })
    await page.screenshot({ path: OUT + '/86-vision-end.png' })
    console.log('vision clicks', hits, 'stored', JSON.stringify(await page.evaluate(() => window.__escaque.store.profile.vision)))
  }

  if (only.includes('practice')) {
    await page.click('.nav-btn:has-text("Prácticas")')
    await sleep(600)
    await page.screenshot({ path: OUT + '/70-practice-list.png' })
    const ids = only.filter((a) => a.startsWith('d-'))
    for (const id of ids.length ? ids : ['d-2r', 'd-break', 'd-kpk-hold', 'd-attack1', 'd-kqk']) {
      await page.evaluate((id) => window.__escaque.app.navigate('practice', { drill: id }), id)
      await sleep(700)
      const dp = await page.evaluate(() => window.__escaque.drillPage)
      const userColor = dp.fen.split(' ')[1]
      const t0 = Date.now()
      let shot = false
      while (Date.now() - t0 < 240000) {
        if (await visible(page, '.drill-result')) break
        const fen = await page.evaluate(() => {
          const b = document.querySelector('.stage .cb').__board
          return b.movable.color ? b.fen : null
        })
        if (!fen || fen.split(' ')[1] !== userColor) { await sleep(200); continue }
        if (!shot) { await page.screenshot({ path: `${OUT}/71-drill-${id}.png` }); shot = true }
        const best = await page.evaluate(async ({ fen, goal }) => {
          const eng = await window.__escaque.engines.analysis()
          if (goal === 'promote' || goal === 'win') {
            const promos = window.__escaque.legalPromotions(fen)
            if (promos.length) {
              const r = await eng.search({ fen, depth: 14, searchmoves: promos })
              const l = r.lines && r.lines[0]
              if (l && l.score && (l.score.mate > 0 || l.score.cp >= 300)) return r.bestmove
            }
            if (goal === 'promote') {
              const pushes = window.__escaque.legalPawnPushes(fen)
              if (pushes.length) {
                const r = await eng.search({ fen, depth: 18, searchmoves: pushes })
                const l = r.lines && r.lines[0]
                if (l && l.score && (l.score.mate > 0 || l.score.cp >= 400)) return r.bestmove
              }
            }
          }
          // search with the game history so the engine avoids repetitions
          const g = window.__escaque.engineGame
          const moves = g ? g.chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || '')) : []
          const r = g ? await eng.search({ fen: g.fen0, moves, depth: 20 }) : await eng.search({ fen, depth: 20 })
          return r.bestmove
        }, { fen, goal: dp.goal })
        await playUci(page, best)
        await sleep(400)
      }
      await sleep(300)
      await page.screenshot({ path: `${OUT}/72-drill-${id}-end.png` })
      const r = await page.evaluate((id) => window.__escaque.store.profile.drills[id], id)
      console.log(`drill ${id}: ${JSON.stringify(r)} ${((Date.now() - t0) / 1000).toFixed(0)}s`)
      if (!r || !r.stars) throw new Error('drill not completed: ' + id)
    }
    await page.click('.nav-btn:has-text("Prácticas")')
    await sleep(500)
    await page.screenshot({ path: OUT + '/73-practice-list-after.png' })
    // achievements and extended profile stats
    await page.click('.nav-btn:has-text("Perfil")')
    await sleep(400)
    await page.screenshot({ path: OUT + '/74-profile-summary.png', fullPage: true })
    await page.click('.tabs button:has-text("Logros")')
    await sleep(400)
    await page.screenshot({ path: OUT + '/75-achievements.png', fullPage: true })
    console.log('achievements:', JSON.stringify(Object.keys(await page.evaluate(() => window.__escaque.store.profile.achievements))))
    console.log('toasts seen:', await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | ')))
  }

  if (only.includes('alllessons')) {
    // every lesson of the curriculum; optional filter: alllessons p6 (prefix)
    globalThis.localStorage = { getItem: () => null, setItem: () => {} }
    const { LESSONS } = await import(require('path').join(__dirname, '..', 'src/content/lessons.js'))
    const prefix = only.find((a) => /^p\d/.test(a)) || ''
    const failed = []
    for (const l of LESSONS) {
      if (!l.id.startsWith(prefix)) continue
      try {
        await runLesson(page, l.id, true)
      } catch (e) {
        failed.push(l.id + ': ' + e.message)
        console.log('FAILED', l.id, e.message)
        await page.screenshot({ path: `${OUT}/59-failed-${l.id}.png` })
      }
    }
    console.log('all lessons done; failed:', failed.length ? failed.join(' | ') : 'none')
  }

  if (want('lessons')) {
    await runLesson(page, 'p1-1', true)
    await runLesson(page, 'p1-2', true)
    await runLesson(page, 'p2-1', true)
    await runLesson(page, 'p1-3', true)
    await runLesson(page, 'p3-2', true)
    await runLesson(page, 'p5-1', true)
    await runLesson(page, 'p4-1', true)
    await runLesson(page, 'p2-5', true)
    await page.screenshot({ path: OUT + '/56-lesson-end.png' })
  }

  if (want('openings')) {
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    await page.click('.rep-card:has-text("Giuoco Pianissimo") button:has-text("Entrenar")')
    await sleep(600)
    const t0 = Date.now()
    while (Date.now() - t0 < 60000) {
      if (await visible(page, 'h4:has-text("Línea perfecta"), h4:has-text("Línea completada")')) break
      const exp = await page.evaluate(() => {
        const m = window.__escaque.trainerExpected
        const b = document.querySelector('.stage .cb').__board
        return m && b.movable.color === m.color ? m.from + m.to : null
      })
      if (!exp) { await sleep(200); continue }
      await playUci(page, exp)
      await page.evaluate(() => (window.__escaque.trainerExpected = null))
      await sleep(400)
    }
    await page.screenshot({ path: OUT + '/57-opening-trained.png' })
    console.log('repertoire:', JSON.stringify(await page.evaluate(() => window.__escaque.store.profile.repertoire)))
  }

  if (only.includes('londres')) {
    // the London System: subgroups, guide, every line in the trainer and its traps
    const SH = require('path').join(__dirname, '..', 'shots')
    require('fs').mkdirSync(SH, { recursive: true })
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    await page.click('.rep-filter button[data-v="w"]')
    await sleep(300)
    console.log('London subgroups:', JSON.stringify(await page.$$eval('.sub-title', (els) => els.map((e) => e.textContent))))
    await page.$eval('.sub-title', (e) => e.scrollIntoView())
    await page.screenshot({ path: SH + '/l1-london-list.png' })
    await page.click('.guide-card:has-text("Sistema Londres") button:has-text("Leer la guía")')
    await sleep(300)
    console.log('guide line subgroups:', JSON.stringify(await page.$$eval('.modal .guide .sub-title', (els) => els.map((e) => e.textContent))))
    await page.$eval('.modal .guide .sub-title', (e) => e.scrollIntoView())
    await page.screenshot({ path: SH + '/l2-london-guide.png' })
    await page.keyboard.press('Escape')
    const { REPERTOIRE } = await import(require('path').join(__dirname, '..', 'src', 'content', 'repertoire.js'))
    const ids = REPERTOIRE.filter((l) => l.group.includes('Londres') && l.side === 'w').map((l) => l.id)
    console.log('London lines:', ids.length)
    for (const id of ids) {
      await page.evaluate((id) => window.__escaque.app.navigate('openings', { line: id, trainer: true }), id)
      await sleep(400)
      const t0 = Date.now()
      let done = false
      while (Date.now() - t0 < 60000) {
        if (await visible(page, 'h4:has-text("Línea perfecta"), h4:has-text("Línea completada")')) { done = true; break }
        const exp = await page.evaluate(() => {
          const m = window.__escaque.trainerExpected
          const b = document.querySelector('.stage .cb').__board
          return m && b.movable.color === m.color ? m.from + m.to : null
        })
        if (!exp) { await sleep(150); continue }
        await playUci(page, exp)
        await page.evaluate(() => (window.__escaque.trainerExpected = null))
        await sleep(250)
      }
      if (!done) throw new Error('London line not completed: ' + id)
      if (id === 'w-londres-qe7') await page.screenshot({ path: SH + '/l3-london-line.png' })
    }
    const rep = await page.evaluate(() => window.__escaque.store.profile.repertoire)
    console.log('London lines trained:', ids.filter((id) => rep[id]).length, '/', ids.length)
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(300)
    await page.click('[role=tab]:has-text("Trampas")')
    await sleep(300)
    console.log('trap groups:', JSON.stringify(await page.$$eval('.section-title', (els) => els.map((e) => e.textContent))))
    await page.click('.card:has-text("Bxh7+") button:has-text("Ver la trampa"), .card:has-text("Axh7+") button:has-text("Ver la trampa")')
    await sleep(300)
    for (let k = 0; k < 40; k++) await page.click('button[aria-label="Siguiente"], button[title="Siguiente"]').catch(() => {})
    await sleep(300)
    console.log('London trap end:', (await page.textContent('.coach-say')).slice(0, 160))
    await page.screenshot({ path: SH + '/l4-london-trap.png' })
  }

  if (only.includes('curso')) {
    // the London course: reached from the guide card and the guide modal, every lesson played
    // in Aperturas, «Volver al curso», and the six-step counter leaves the course out
    const SH = require('path').join(__dirname, '..', 'shots')
    require('fs').mkdirSync(SH, { recursive: true })
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    await page.click('.guide-card:has-text("Sistema Londres") button:has-text("Curso")')
    await sleep(400)
    console.log('course tab:', await page.textContent('[role=tab][aria-selected=true]'), '| cards:', await page.$$eval('.lesson-grid[data-course=londres] .lesson-card strong', (els) => els.length))
    await page.screenshot({ path: SH + '/c1-course-tab.png' })
    await page.click('.group-head button:has-text("Guía")')
    await sleep(300)
    await page.$eval('.modal .course-cta', (e) => e.scrollIntoView())
    await page.screenshot({ path: SH + '/c2-guide-cta.png' })
    await page.click('.modal .course-cta button')
    await sleep(500)
    const head = await page.textContent('.lesson-head')
    const nav = await page.textContent('.nav-btn[aria-current=page], .nav-btn.active').catch(() => '?')
    console.log('player head:', head.replace(/\s+/g, ' ').trim(), '| menu:', nav.trim())
    if (!/Curso del Sistema Londres/.test(head) || !/Cursos/.test(head)) throw new Error('course header missing')
    await page.screenshot({ path: SH + '/c3-course-lesson.png' })
    const { COURSES } = await import(require('path').join(__dirname, '..', 'src', 'content', 'lessons.js'))
    const ids = COURSES.find((c) => c.id === 'londres').lessons.map((l) => l.id)
    for (const id of ids) {
      await runLesson(page, id, id === 'lon-2' || id === 'lon-8', 'openings')
      const end = await page.textContent('.lesson-end .btn-row')
      if (!/Volver al curso/.test(end)) throw new Error('no «Volver al curso» after ' + id)
    }
    await page.screenshot({ path: SH + '/c4-course-end.png' })
    await clickBtn(page, 'Volver al curso')
    await sleep(400)
    console.log('course progress:', (await page.textContent('.course-progress')).replace(/\s+/g, ' ').trim())
    await page.screenshot({ path: SH + '/c5-course-done.png' })
    await page.click('.nav-btn:has-text("Lecciones")')
    await sleep(300)
    console.log('lessons header:', (await page.textContent('.view-head p')).match(/Llevas \d+ de \d+/)[0])
  }

  if (want('guides')) {
    const SH = require('path').join(__dirname, '..', 'shots')
    require('fs').mkdirSync(SH, { recursive: true })
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    console.log('guide cards:', JSON.stringify(await page.$$eval('.guide-card strong', (els) => els.map((e) => e.textContent))))
    await page.screenshot({ path: SH + '/g1-guides.png' })
    await page.click('.guide-card:has-text("Sistema Londres") button:has-text("Leer la guía")')
    await sleep(300)
    console.log('guide sections:', JSON.stringify(await page.$$eval('.modal .guide h4', (els) => els.map((e) => e.textContent))))
    await page.screenshot({ path: SH + '/g2-guide-modal.png' })
    await page.click('.modal button:has-text("Empezar por la primera línea")')
    await sleep(500)
    console.log('line title:', await page.$eval('.panel h3', (e) => e.textContent))
    await page.click('button[aria-label="Siguiente"], button[title="Siguiente"]').catch(() => {})
    await sleep(200)
    await page.screenshot({ path: SH + '/g3-line-study.png' })
    await page.click('.seg button[data-v="train"]')
    await sleep(500)
    const t0 = Date.now()
    while (Date.now() - t0 < 60000) {
      if (await visible(page, 'h4:has-text("Línea perfecta"), h4:has-text("Línea completada")')) break
      const exp = await page.evaluate(() => {
        const m = window.__escaque.trainerExpected
        const b = document.querySelector('.stage .cb').__board
        return m && b.movable.color === m.color ? m.from + m.to : null
      })
      if (!exp) { await sleep(200); continue }
      await playUci(page, exp)
      await page.evaluate(() => (window.__escaque.trainerExpected = null))
      await sleep(400)
    }
    await page.screenshot({ path: SH + '/g4-line-trained.png' })
    console.log('repertoire after guide line:', JSON.stringify(await page.evaluate(() => window.__escaque.store.profile.repertoire['w-londres-d5'] || null)))
    // side filter and jump to a group
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    await page.click('.rep-filter button[data-v="b"]')
    await sleep(200)
    console.log('groups con negras:', JSON.stringify(await page.$$eval('.group-head h3', (els) => els.map((e) => e.textContent))))
    await page.click('.rep-filter button[data-v="w"]')
    await sleep(200)
    await page.click('.guide-card:has-text("India de Rey") button:has-text("Ver las líneas")')
    await sleep(900)
    console.log('jump to India de Rey visible:', await page.evaluate(() => { const el = document.querySelector('[id$="india-de-rey"]'); if (!el) return 'missing'; const r = el.getBoundingClientRect(); return r.top > -5 && r.top < window.innerHeight / 2 }))
    await page.screenshot({ path: SH + '/g5-india-lines.png' })
    // the new trap
    await page.click('.tabs button:has-text("Trampas"), [role="tab"]:has-text("Trampas")')
    await sleep(300)
    await page.click('.card:has-text("Caro-Kann") button:has-text("Ver la trampa")')
    await sleep(300)
    for (let k = 0; k < 11; k++) { await page.click('button[aria-label="Siguiente"], button[title="Siguiente"]'); await sleep(120) }
    await page.screenshot({ path: SH + '/g6-caro-trap.png' })
    console.log('trap end text:', await page.$eval('.coach-say', (e) => e.textContent.slice(0, 160)))
    // train a line with Black (Caro-Kann, Classical)
    await page.click('.nav-btn:has-text("Aperturas")')
    await sleep(400)
    await page.click('.rep-card:has-text("Variante Clásica (4") button:has-text("Entrenar")')
    await sleep(600)
    const t1 = Date.now()
    let played = 0
    while (Date.now() - t1 < 90000) {
      if (await visible(page, 'h4:has-text("Línea perfecta"), h4:has-text("Línea completada")')) break
      const exp = await page.evaluate(() => {
        const m = window.__escaque.trainerExpected
        const b = document.querySelector('.stage .cb').__board
        return m && b.movable.color === m.color ? m.from + m.to : null
      })
      if (!exp) { await sleep(200); continue }
      await playUci(page, exp)
      played++
      await page.evaluate(() => (window.__escaque.trainerExpected = null))
      await sleep(400)
    }
    await page.screenshot({ path: SH + '/g7-caro-trained.png' })
    console.log('caro line trained, moves played:', played, JSON.stringify(await page.evaluate(() => window.__escaque.store.profile.repertoire['b-caro-clasica'] || null)))
  }

  if (want('analysis')) {
    await page.click('.nav-btn:has-text("Análisis")')
    await sleep(500)
    await clickBtn(page, 'Cargar FEN o PGN')
    await sleep(300)
    await page.fill('#load-text', '[White "Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0')
    await page.click('.modal button:has-text("Cargar")')
    await sleep(1500)
    await page.screenshot({ path: OUT + '/58-analysis-pgn.png' })
    await clickBtn(page, 'Revisar como partida')
    await sleep(400)
    await page.click('.modal button:has-text("Blancas")')
    const ta = Date.now()
    await page.waitForSelector('.acc-box', { timeout: 300000 })
    console.log('opera review time', ((Date.now() - ta) / 1000).toFixed(1), 's')
    await sleep(500)
    await page.screenshot({ path: OUT + '/59-opera-report.png' })
    const accs = await page.evaluate(() => [...document.querySelectorAll('.acc-box')].map((x) => x.textContent.replace(/\s+/g, ' ')))
    console.log('opera accuracy boxes:', JSON.stringify(accs))
    await clickBtn(page, 'Empezar revisión')
    await sleep(600)
    // jump to Bxd7+ / Qb8+ region to view a brilliant badge
    const badges = await page.evaluate(() => [...document.querySelectorAll('.ml-move .cls-ic, .moves .cls-ic, .move .cls-ic')].length)
    console.log('class icons in move list:', badges)
    await page.screenshot({ path: OUT + '/60-opera-moves.png' })
  }

  console.log(errors.join('\n') || 'no console errors')
  await browser.close()
  srv.close()
})().catch((e) => { console.error('TEST FAILED', e); process.exit(1) })
