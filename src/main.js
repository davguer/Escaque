// Escaque — app bootstrap: shell, navigation and global services.
import { h, clear } from './core/util.js'
import { app, applyAppearance } from './app.js'
import { store } from './core/store.js'
import { initCaps, caps } from './core/caps.js'
import { engines } from './core/engine.js'
import { safeChess } from './core/chess.js'
import { setSound } from './core/sound.js'
import { ICONS, BRAND } from './ui/icons.js'
import { toast } from './ui/components.js'
import * as home from './views/home.js'
import * as play from './views/play.js'
import * as review from './views/review.js'
import * as puzzles from './views/puzzles.js'
import * as lessons from './views/lessons.js'
import * as openings from './views/openings.js'
import * as analysis from './views/analysis.js'
import * as profile from './views/profile.js'
import * as practice from './views/practice.js'
import { openCoachChat, aiEnabled } from './views/coach.js'
import { initAchievements } from './logic/achievements.js'

const NAV = [
  ['home', 'Inicio', 'home'],
  ['play', 'Jugar', 'play'],
  ['puzzles', 'Táctica', 'puzzle'],
  ['practice', 'Prácticas', 'target'],
  ['lessons', 'Lecciones', 'lessons'],
  ['openings', 'Aperturas', 'openings'],
  ['analysis', 'Análisis', 'analysis', 'nav-opt'],
  ['profile', 'Perfil', 'profile'],
]

function buildShell() {
  const root = document.getElementById('app')
  clear(root)
  const rail = h('nav.rail', { 'aria-label': 'Secciones' })
  const brand = h('a.brand', { href: '#home', on: { click: (e) => (e.preventDefault(), app.navigate('home')) } })
  brand.innerHTML = BRAND
  brand.appendChild(h('span.brand-name', 'Escaque'))
  rail.appendChild(brand)
  const buttons = {}
  for (const [key, label, icon, cls] of NAV) {
    const b = h('button.nav-btn' + (cls ? '.' + cls : ''), { type: 'button', html: ICONS[icon], on: { click: () => app.navigate(key, key === 'play' ? {} : {}) } })
    b.appendChild(h('span', label))
    buttons[key] = b
    rail.appendChild(b)
  }
  const engStatus = h('div.rail-status', 'Motor: se cargará al jugar')
  const coachBtn = h('button.nav-btn', { type: 'button', html: ICONS.sparkle, on: { click: () => openCoachChat() } })
  coachBtn.appendChild(h('span', 'Coach'))
  const themeBtn = h('button.nav-btn', { type: 'button', on: { click: () => cycleTheme() } })
  const soundBtn = h('button.nav-btn', { type: 'button', on: { click: () => toggleSound() } })
  // full-screen mode: no side menu and a bigger board (button shown only on screens with a board)
  const fsBtn = h('button.nav-btn.fs-toggle', { type: 'button', title: 'Pantalla completa (tecla F)', html: ICONS.expand, on: { click: () => setFocusMode(true) } })
  fsBtn.appendChild(h('span', 'Pantalla completa'))
  const foot = h('div.rail-foot', fsBtn, coachBtn, themeBtn, soundBtn, engStatus)
  rail.appendChild(foot)
  const main = h('main.main#view', { tabindex: '-1' })
  // floating button: leaves full-screen mode (and, on phones, also enters it)
  const fsFab = h('button.fs-fab', { type: 'button', on: { click: () => setFocusMode(!focusMode) } })
  root.append(h('div.app', rail, main), fsFab)
  app.container = main

  let focusMode = false
  function setFocusMode(on) {
    if (on && !focusMode) toast('Pantalla completa. Para salir, pulsa Esc o el botón de arriba a la derecha.', 3500)
    focusMode = on
    document.documentElement.classList.toggle('focus-mode', on)
    fsFab.innerHTML = on ? ICONS.shrink : ICONS.expand
    fsFab.appendChild(h('span', on ? 'Salir de pantalla completa' : 'Pantalla completa'))
    fsFab.title = on ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'
    // also the browser's own full screen when allowed (not inside every frame, nor on iPhone)
    try {
      if (on && document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {})
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {})
    } catch (e) {}
  }
  setFocusMode(false)
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && focusMode) setFocusMode(false)
  })
  const hasBoard = () => !!main.querySelector('.stage')
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    const t = e.target
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
    if (document.querySelector('.modal-back')) return
    if (e.key === 'Escape' && focusMode) setFocusMode(false)
    else if ((e.key === 'f' || e.key === 'F') && (focusMode || hasBoard())) setFocusMode(!focusMode)
  })
  // leaving the board screens leaves full-screen mode (views may draw the board a bit later)
  app.onNavigate(() => {
    if (!focusMode) return
    setTimeout(() => {
      if (focusMode && !hasBoard()) setFocusMode(false)
    }, 700)
  })

  function refreshFoot() {
    const s = store.profile.settings
    themeBtn.innerHTML = s.theme === 'dark' ? ICONS.moon : s.theme === 'light' ? ICONS.sun : ICONS.sun
    themeBtn.appendChild(h('span', s.theme === 'dark' ? 'Tema oscuro' : s.theme === 'light' ? 'Tema claro' : 'Tema del sistema'))
    soundBtn.innerHTML = s.sound ? ICONS.sound : ICONS.mute
    soundBtn.appendChild(h('span', s.sound ? 'Sonido' : 'Silencio'))
    coachBtn.hidden = !aiEnabled()
  }
  function cycleTheme() {
    const order = ['system', 'light', 'dark']
    const s = store.profile.settings
    const next = order[(order.indexOf(s.theme) + 1) % order.length]
    store.mutate((p) => (p.settings.theme = next))
    applyAppearance()
    refreshFoot()
  }
  function toggleSound() {
    store.mutate((p) => (p.settings.sound = !p.settings.sound))
    setSound(store.profile.settings.sound)
    refreshFoot()
  }
  refreshFoot()
  store.on((w) => {
    if (w === 'caps') refreshFoot()
    if (w === 'profile') {
      applyAppearance()
      setSound(store.profile.settings.sound)
      refreshFoot()
    }
  })
  app.onNavigate((name) => {
    for (const k in buttons) {
      if (k === name || (k === 'play' && name === 'review')) buttons[k].setAttribute('aria-current', 'page')
      else buttons[k].removeAttribute('aria-current')
    }
    main.focus({ preventScroll: true })
  })
  engines.onChange((status, flavor) => {
    engStatus.textContent =
      status === 'ready' ? (flavor === 'wasm' ? 'Motor: Stockfish 17.1 listo' : 'Motor: Stockfish 17.1 (modo JS)') : status === 'loading' ? 'Motor: cargando…' : status === 'failed' ? 'Motor: no disponible' : 'Motor: en espera'
    if (status === 'failed') toast('No he podido cargar el motor de ajedrez. Prueba a recargar la página.', 6000)
  })
}

async function start() {
  await store.init()
  applyAppearance()
  setSound(store.profile.settings.sound)
  app.register('home', home)
  app.register('play', play)
  app.register('review', review)
  app.register('puzzles', puzzles)
  app.register('practice', practice)
  app.register('lessons', lessons)
  app.register('openings', openings)
  app.register('analysis', analysis)
  app.register('profile', profile)
  buildShell()
  const initial = (location.hash || '').replace('#', '')
  const target = app.views[initial] && !['review'].includes(initial) ? initial : 'home'
  app.navigate(store.profile.onboarded ? target : 'home', {}, { replace: true })
  window.addEventListener('popstate', () => {
    const k = (location.hash || '').replace('#', '')
    if (app.views[k] && k !== app.view && k !== 'review') app.navigate(k, {}, { replace: true })
  })
  initCaps(() => {}).then(() => store.emit('caps'))
  window.__escaque = {
    app,
    store,
    engines,
    // test helper: legal promotion moves (uci) in a position
    legalPromotions: (fen) => {
      const c = safeChess(fen)
      return c ? c.moves({ verbose: true }).filter((m) => m.promotion === 'q').map((m) => m.from + m.to + m.promotion) : []
    },
    legalPawnPushes: (fen) => {
      const c = safeChess(fen)
      return c ? c.moves({ verbose: true }).filter((m) => m.piece === 'p' && !m.captured && (!m.promotion || m.promotion === 'q')).map((m) => m.from + m.to + (m.promotion || '')) : []
    },
  }
  initAchievements()
  // a synced profile may arrive later from the account database
  let lastMode = store.mode
  store.on((w) => {
    if (w === 'mode' && store.mode !== lastMode) {
      lastMode = store.mode
      if (app.view === 'home') app.navigate('home', {}, { replace: true })
    }
  })
  // warm the engine shortly after start so the first game is instant
  setTimeout(() => engines.warm(), 1500)
}

start().catch((e) => {
  console.error(e)
  const root = document.getElementById('app')
  if (root) root.textContent = 'No se ha podido iniciar Escaque: ' + (e && e.message)
})
