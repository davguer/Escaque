// Reusable UI pieces: modal, toast, confirm, avatars, classification icons,
// notation, eval bar, eval graph, move list, player plates.
import { h, clear, fmtClock } from '../core/util.js'
import { CLS_GLYPH, ICONS } from './icons.js'
import { FACES, faceSvg } from './faces.js'
import { CLASSES, winPct, fmtScore } from '../logic/classify.js'
import { store } from '../core/store.js'

// ---------- modal / toast / confirm ----------
export function modal({ title, body, actions = [], wide = false, onClose, dismissable = true }) {
  const back = h('div.modal-back', { role: 'dialog', 'aria-modal': 'true' })
  const box = h('div.modal' + (wide ? '.wide' : ''))
  if (title) box.appendChild(h('h2', title))
  if (body) box.appendChild(body instanceof Node ? body : h('div', { html: body }))
  const close = () => {
    back.remove()
    document.removeEventListener('keydown', onKey)
    onClose && onClose()
  }
  if (actions.length) {
    const row = h('div.modal-actions')
    for (const a of actions) {
      row.appendChild(
        h(
          'button.btn' + (a.primary ? '.btn-primary' : '') + (a.danger ? '.btn-danger' : ''),
          {
            type: 'button',
            on: {
              click: async () => {
                const r = a.onClick ? await a.onClick() : undefined
                if (r !== false) close()
              },
            },
          },
          a.label,
        ),
      )
    }
    box.appendChild(row)
  }
  back.appendChild(box)
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissable) close()
  }
  document.addEventListener('keydown', onKey)
  back.addEventListener('pointerdown', (e) => {
    if (e.target === back && dismissable) close()
  })
  document.body.appendChild(back)
  const f = box.querySelector('button.btn-primary, button, input, textarea, select')
  f && setTimeout(() => f.focus({ preventScroll: true }), 30)
  return { close, box }
}

export function confirmDialog(title, text, okLabel = 'Aceptar', { danger = false, cancelLabel = 'Cancelar' } = {}) {
  return new Promise((resolve) => {
    let done = false
    modal({
      title,
      body: h('p.muted', text),
      actions: [
        { label: cancelLabel, onClick: () => ((done = true), resolve(false)) },
        { label: okLabel, primary: !danger, danger, onClick: () => ((done = true), resolve(true)) },
      ],
      onClose: () => !done && resolve(false),
    })
  })
}

let toastRoot = null
export function toast(text, ms = 2600) {
  if (!toastRoot) {
    toastRoot = h('div.toasts', { role: 'status', 'aria-live': 'polite' })
    document.body.appendChild(toastRoot)
  }
  const t = h('div.toast', text)
  toastRoot.appendChild(t)
  setTimeout(() => t.remove(), ms)
}

export function iconEl(name, cls = '') {
  return h('span' + (cls ? '.' + cls : ''), { html: ICONS[name] || '', style: { display: 'inline-flex' } })
}

export function iconBtn(name, label, onClick, opts = {}) {
  return h('button.icon-btn', { type: 'button', title: label, 'aria-label': label, html: ICONS[name], on: { click: onClick }, ...opts })
}

export function btn(label, onClick, { primary = false, icon = null, cls = '', title = null, disabled = false } = {}) {
  const b = h('button.btn' + (primary ? '.btn-primary' : '') + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', title, disabled, on: { click: onClick } })
  if (icon) b.appendChild(h('span', { html: ICONS[icon], style: { display: 'inline-flex' } }))
  b.appendChild(document.createTextNode(label))
  return b
}

// ---------- classification icon ----------
export function classIcon(cls, size = '') {
  const c = CLASSES[cls]
  return h('span.ci.cls-' + cls + (size ? '.' + size : ''), { title: c ? c.label : cls, html: CLS_GLYPH[cls] || '' })
}

// ---------- avatars ----------
export function botAvatar(bot, size = '') {
  const a = h('div.avatar' + (size ? '.' + size : ''), { style: { '--av': bot.color || '#888' }, title: bot.name })
  const face = FACES[bot.id]
  if (face) {
    a.classList.add('face')
    a.innerHTML = faceSvg(face)
  } else a.appendChild(h('div.pc.' + (isDark(bot.color) ? 'w' : 'b') + (bot.glyph || 'k').toUpperCase()))
  return a
}

function isDark(hex) {
  if (!hex || hex[0] !== '#') return true
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b < 150
}

export function userAvatar(size = '') {
  const a = h('div.avatar' + (size ? '.' + size : ''), { style: { '--av': 'var(--accent)' } })
  a.appendChild(h('div.pc.wN'))
  return a
}

export function coachAvatar() {
  return h('div.coach-avatar', {
    html: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="var(--fg)"/><path d="M15 38h18v-3H15z" fill="var(--accent)"/><path d="M17 35c0-6 3-8 4-11-3 1-5 1-6-1 2-4 6-9 11-10l1-3 2 3c4 2 6 7 6 13 0 4-1 6-2 9z" fill="var(--accent)"/><circle cx="27.5" cy="17" r="1.6" fill="var(--fg)"/></svg>`,
  })
}

// ---------- notation ----------
const ES = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }

/** Format SAN as a DOM fragment according to the notation setting. */
export function sanNode(san, color = 'w', notation) {
  notation = notation || store.profile.settings.notation || 'fig'
  const frag = h('span.san')
  if (!san) return frag
  if (notation === 'en') {
    frag.appendChild(document.createTextNode(san))
    return frag
  }
  if (notation === 'es') {
    frag.appendChild(document.createTextNode(sanText(san, 'es')))
    return frag
  }
  // figurines
  let s = san
  const m = s.match(/^([KQRBN])/)
  if (m) {
    frag.appendChild(h('span.fig.' + color + m[1]))
    s = s.slice(1)
  }
  const pm = s.match(/^(.*=)([QRBN])(.*)$/)
  if (pm) {
    frag.appendChild(document.createTextNode(pm[1]))
    frag.appendChild(h('span.fig.' + color + pm[2]))
    frag.appendChild(document.createTextNode(pm[3]))
  } else frag.appendChild(document.createTextNode(s))
  return frag
}

/** Plain-text SAN in Spanish letters (used in coach text and for the AI). */
export function sanText(san, notation) {
  notation = notation || (store.profile.settings.notation === 'en' ? 'en' : 'es')
  if (!san) return ''
  if (notation === 'en') return san
  return san.replace(/^([KQRBN])/, (x) => ES[x]).replace(/=([QRBN])/, (x, p) => '=' + ES[p])
}

/** Replace SAN tokens inside a coach text by notation-aware text. */
export function coachText(text) {
  const n = store.profile.settings.notation
  // keep "…" glued to the move that follows it (no line break inside "…Nf6")
  text = String(text).replace(/…(?=\S)/g, '…\u2060')
  if (n === 'en') return text
  return text.replace(/\b([KQRBN])([a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/g, (m, p, rest) => ES[p] + rest.replace(/=([QRBN])/, (x, q) => '=' + ES[q])).replace(/\bO-O(-O)?\b/g, (x) => x)
}

// ---------- eval bar ----------
export class EvalBar {
  constructor() {
    this.el = h('div.evalbar', { 'aria-label': 'Barra de evaluación' })
    this.fill = h('div.fill')
    this.top = h('span.val.top')
    this.bottom = h('span.val.bottom')
    this.el.append(this.fill, this.top, this.bottom)
    this.set(null, 'w')
  }
  set(scoreWhite, orientation = 'w') {
    this.el.dataset.orient = orientation
    let pct = 50
    let txt = '0,0'
    if (scoreWhite) {
      if (scoreWhite.mate != null && Math.abs(scoreWhite.mate) < 1) {
        pct = scoreWhite.mate > 0 ? 100 : 0
        txt = scoreWhite.mate > 0 ? '1-0' : '0-1'
      } else {
        pct = winPct(scoreWhite)
        txt = fmtScore(scoreWhite).replace('+', '')
      }
    }
    // white fills from the bottom when white is at the bottom
    this.fill.style.height = pct + '%'
    const whiteBetter = pct >= 50
    const atBottom = orientation === 'w' ? whiteBetter : !whiteBetter
    this.top.textContent = atBottom ? '' : txt
    this.bottom.textContent = atBottom ? txt : ''
    // keep text readable on its background
    const whiteText = '#2a2f35'
    const blackText = '#e9e6df'
    const bottomIsWhite = orientation === 'w'
    this.bottom.style.color = bottomIsWhite ? whiteText : blackText
    this.top.style.color = bottomIsWhite ? blackText : whiteText
    this.el.title = scoreWhite ? 'Evaluación: ' + fmtScore(scoreWhite) : 'Evaluación'
  }
}

// ---------- eval graph (white win%) ----------
export function evalGraph(values, { current = -1, marks = [], onPick } = {}) {
  // values: win% (white POV) per ply, starting with the initial position
  const W = 600
  const H = 110
  const n = Math.max(values.length - 1, 1)
  const x = (i) => (i / n) * W
  const y = (v) => H - (v / 100) * H
  let d = `M0,${H} `
  values.forEach((v, i) => {
    d += `L${x(i).toFixed(1)},${y(v).toFixed(1)} `
  })
  d += `L${W},${H} Z`
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('class', 'graph')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Gráfica de ventaja')
  const area = document.createElementNS(ns, 'path')
  area.setAttribute('d', d)
  area.setAttribute('class', 'area')
  svg.appendChild(area)
  const mid = document.createElementNS(ns, 'line')
  mid.setAttribute('x1', 0)
  mid.setAttribute('x2', W)
  mid.setAttribute('y1', H / 2)
  mid.setAttribute('y2', H / 2)
  mid.setAttribute('class', 'mid')
  svg.appendChild(mid)
  for (const m of marks) {
    const c = document.createElementNS(ns, 'circle')
    c.setAttribute('cx', x(m.i))
    c.setAttribute('cy', y(values[m.i] ?? 50))
    c.setAttribute('r', 5)
    c.setAttribute('fill', `var(--c-${m.cls})`)
    c.setAttribute('stroke', '#fff')
    c.setAttribute('stroke-width', 1.5)
    c.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.appendChild(c)
  }
  if (current >= 0) {
    const cur = document.createElementNS(ns, 'line')
    cur.setAttribute('x1', x(current))
    cur.setAttribute('x2', x(current))
    cur.setAttribute('y1', 0)
    cur.setAttribute('y2', H)
    cur.setAttribute('class', 'cursor')
    cur.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.appendChild(cur)
  }
  if (onPick) {
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect()
      const i = Math.round(((e.clientX - r.left) / r.width) * n)
      onPick(Math.max(0, Math.min(n, i)))
    })
  }
  return svg
}

// ---------- move list ----------
/**
 * plies: [{san, color, cls?}] ; current: index of selected ply (-1 = start)
 */
export function moveList(plies, current, onSelect, { showClasses = false, startColor = 'w', startNumber = 1 } = {}) {
  const el = h('div.moves')
  let n = startNumber
  let i = 0
  if (startColor === 'b' && plies.length) {
    el.append(h('div.no', `${n}.`), h('div'), mvBtn(plies[0], 0))
    i = 1
    n++
  }
  for (; i < plies.length; i += 2) {
    const alt = ((i / 2) | 0) % 2 === 1
    el.append(h('div.no' + (alt ? '.row-alt' : ''), `${n}.`), mvBtn(plies[i], i, alt), plies[i + 1] ? mvBtn(plies[i + 1], i + 1, alt) : h('div' + (alt ? '.row-alt' : '')))
    n++
  }
  function mvBtn(p, idx, alt) {
    const b = h('button.mv' + (idx === current ? '.cur' : '') + (alt ? '.row-alt' : ''), {
      type: 'button',
      dataset: { ply: idx },
      on: { click: () => onSelect && onSelect(idx) },
    })
    b.appendChild(sanNode(p.san, p.color))
    if (showClasses && p.cls && !['good', 'excellent'].includes(p.cls)) {
      const ic = classIcon(p.cls)
      ic.classList.add('ico')
      b.appendChild(ic)
    }
    return b
  }
  return el
}

export function scrollToCurrent(container) {
  const cur = container.querySelector('.mv.cur')
  if (cur) {
    const c = container.getBoundingClientRect()
    const r = cur.getBoundingClientRect()
    if (r.top < c.top || r.bottom > c.bottom) cur.scrollIntoView({ block: 'nearest' })
  }
}

// ---------- player plate ----------
export function plate({ name, sub, avatar, clock = null }) {
  const el = h('div.plate')
  const nameEl = h('span.plate-name', name)
  const subEl = h('div.plate-sub', sub || '')
  const clockEl = clock != null ? h('div.clock', fmtClock(clock)) : null
  el.append(avatar, h('div.plate-info', nameEl, subEl))
  if (clockEl) el.append(clockEl)
  return { el, nameEl, subEl, clockEl }
}

/** Captured pieces and material advantage for a side. */
export function capturedNode(fen, color) {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 }
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } }
  for (const ch of fen.split(' ')[0]) {
    if (/[pnbrq]/.test(ch)) count.b[ch]++
    else if (/[PNBRQ]/.test(ch)) count.w[ch.toLowerCase()]++
  }
  const opp = color === 'w' ? 'b' : 'w'
  const vals = { p: 1, n: 3, b: 3, r: 5, q: 9 }
  const wrap = h('span.captured')
  let mat = 0
  for (const t of ['q', 'r', 'b', 'n', 'p']) {
    const missing = Math.max(0, start[t] - count[opp][t])
    for (let i = 0; i < missing; i++) wrap.appendChild(h('span.fig.' + opp + t.toUpperCase()))
    mat += vals[t] * (count[color][t] - count[opp][t])
  }
  if (mat > 0) wrap.appendChild(h('span.adv', '+' + mat))
  return wrap
}

export function tabs(list, active, onChange) {
  const el = h('div.tabs', { role: 'tablist' })
  for (const [key, label] of list) {
    el.appendChild(
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': String(key === active),
          on: {
            click: () => {
              for (const b of el.children) b.setAttribute('aria-selected', 'false')
              el.querySelector(`[data-k="${key}"]`).setAttribute('aria-selected', 'true')
              onChange(key)
            },
          },
          dataset: { k: key },
        },
        label,
      ),
    )
  }
  return el
}

export function seg(options, value, onChange) {
  const el = h('div.seg', { role: 'group' })
  for (const [v, label] of options) {
    el.appendChild(
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': String(v === value),
          on: {
            click: () => {
              for (const b of el.children) b.setAttribute('aria-pressed', 'false')
              el.querySelector(`[data-v="${v}"]`).setAttribute('aria-pressed', 'true')
              onChange(v)
            },
          },
          dataset: { v: String(v) },
        },
        label,
      ),
    )
  }
  return el
}

export function progressBar(pct) {
  const s = h('span', { style: { width: Math.max(0, Math.min(100, pct)) + '%' } })
  const el = h('div.progress', { role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, s)
  el.set = (p) => {
    s.style.width = Math.max(0, Math.min(100, p)) + '%'
    el.setAttribute('aria-valuenow', Math.round(p))
  }
  return el
}

export { clear }

/** Small static board (thumbnails): no interaction, uses the current board and piece themes. */
export function miniBoard(fen, orientation = 'w') {
  const el = h('div.mini-board', { 'aria-hidden': 'true' })
  const rows = String(fen || '').split(' ')[0].split('/')
  const cells = []
  for (let r = 0; r < 8; r++) {
    let f = 0
    for (const ch of rows[r] || '8') {
      if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) cells.push({ r, f: f++ })
      else cells.push({ r, f: f++, p: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase() })
    }
  }
  const order = orientation === 'w' ? cells : cells.slice().reverse()
  for (const c of order) el.appendChild(h('div.' + ((c.r + c.f) % 2 ? 'dark' : 'light'), c.p ? h('div.mp.' + c.p) : null))
  return el
}

/** Row of stars (0-3). */
export function starsNode(n, max = 3) {
  const el = h('span.stars', { 'aria-label': `${n} de ${max} estrellas`, title: `${n} de ${max} estrellas` })
  for (let i = 0; i < max; i++) el.appendChild(h('span.star' + (i < n ? '.on' : ''), '★'))
  return el
}
