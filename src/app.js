// Shared application state and navigation.
import { store } from './core/store.js'

export const app = {
  view: null,
  params: {},
  views: {},
  container: null,
  current: null, // mounted view instance
  session: null, // ongoing game against a bot (survives navigation)
  listeners: new Set(),

  register(name, mod) {
    this.views[name] = mod
  },

  navigate(name, params = {}, { replace = false } = {}) {
    if (this.current && this.current.unmount) {
      try {
        this.current.unmount()
      } catch (e) {
        console.error(e)
      }
    }
    this.view = name
    this.params = params
    const mod = this.views[name]
    if (!mod) return
    this.container.innerHTML = ''
    this.container.scrollTop = 0
    try {
      this.current = mod.mount(this.container, params) || null
    } catch (e) {
      console.error(e)
      this.container.textContent = 'Algo ha fallado al abrir esta pantalla: ' + (e && e.message)
    }
    const hash = '#' + name
    try {
      if (location.hash !== hash) {
        if (replace) history.replaceState(null, '', hash)
        else history.pushState(null, '', hash)
      }
    } catch (e) {
      /* some frames refuse history changes */
    }
    for (const fn of this.listeners) fn(name)
  },

  onNavigate(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  },
}

/** Apply theme, board colours and piece set to the document. */
export function applyAppearance() {
  const s = store.profile.settings
  const root = document.documentElement
  if (s.theme === 'light' || s.theme === 'dark') root.setAttribute('data-theme', s.theme)
  else root.removeAttribute('data-theme')
  const body = document.body
  for (const c of [...body.classList]) if (c.startsWith('bt-') || c.startsWith('ps-')) body.classList.remove(c)
  body.classList.add('bt-' + (s.board || 'vinilo'), 'ps-' + (s.pieces || 'cburnett'))
  body.style.setProperty('--anim', (s.animation ?? 160) + 'ms')
}
