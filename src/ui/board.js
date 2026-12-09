// Interactive chessboard: drag & drop, click-to-move, promotion chooser,
// arrows (including L-shaped knight arrows), circles, square highlights,
// classification badges and user-drawn shapes (right click).
import { Chess } from '../core/chess.js'

const FILES = 'abcdefgh'
const PROMO_ORDER = ['q', 'n', 'r', 'b']
const ARROW_COLORS = {
  best: 'var(--arrow-best)',
  user: 'var(--arrow-user)',
  red: 'var(--arrow-red)',
  blue: 'var(--arrow-blue)',
  yellow: 'var(--arrow-yellow)',
  green: 'var(--arrow-best)',
  threat: 'var(--arrow-red)',
  hint: 'var(--arrow-blue)',
}
// Squares marked with a right click are filled, like on chess.com: red by
// default; Shift green, Alt blue, Ctrl yellow.
const MARK_COLORS = {
  user: 'rgba(235, 97, 80, 0.8)',
  red: 'rgba(235, 97, 80, 0.8)',
  green: 'rgba(172, 206, 89, 0.8)',
  blue: 'rgba(82, 176, 220, 0.8)',
  yellow: 'rgba(255, 170, 0, 0.8)',
}

function fenToMap(fen) {
  const map = {}
  const rows = fen.split(' ')[0].split('/')
  for (let r = 0; r < 8; r++) {
    let f = 0
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        f += parseInt(ch, 10)
      } else {
        const color = ch === ch.toUpperCase() ? 'w' : 'b'
        map[FILES[f] + (8 - r)] = color + ch.toUpperCase()
        f++
      }
    }
  }
  return map
}

export class Board {
  constructor(el, opts = {}) {
    this.el = el
    this.opts = Object.assign(
      {
        orientation: 'w',
        coords: true,
        interactive: true,
        animation: 160,
        showDests: true,
        autoQueen: false,
        onMove: null,
        onSelect: null,
        onShapes: null,
        drawable: true,
        blindfold: false,
      },
      opts,
    )
    this.fen = '8/8/8/8/8/8/8/8 w - - 0 1'
    this.pieces = {} // sq -> element
    this.map = {}
    this.movable = { color: null, dests: new Map() }
    this.lastMove = null
    this.checkSq = null
    this.selected = null
    this.arrows = []
    this.circles = []
    this.badges = []
    this.highlights = []
    this.userShapes = []
    this.build()
  }

  build() {
    const el = this.el
    el.classList.add('cb')
    el.__board = this // lets automated tests read the position
    el.innerHTML = ''
    el.setAttribute('role', 'application')
    el.setAttribute('aria-label', 'Tablero de ajedrez')
    this.sqLayer = document.createElement('div')
    this.sqLayer.className = 'cb-squares'
    this.squares = {}
    for (let i = 0; i < 64; i++) {
      const s = document.createElement('div')
      s.className = 'sq'
      this.sqLayer.appendChild(s)
    }
    this.pcLayer = document.createElement('div')
    this.pcLayer.className = 'cb-pieces'
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    this.svg.setAttribute('class', 'cb-arrows')
    this.svg.setAttribute('viewBox', '0 0 800 800')
    this.svg.setAttribute('aria-hidden', 'true')
    this.badgeLayer = document.createElement('div')
    this.badgeLayer.className = 'cb-badges'
    this.promoLayer = document.createElement('div')
    this.promoLayer.className = 'cb-promo'
    this.promoLayer.hidden = true
    el.append(this.sqLayer, this.pcLayer, this.svg, this.badgeLayer, this.promoLayer)
    this.layoutSquares()
    this.bindEvents()
  }

  // --- geometry -----------------------------------------------------------
  sqToXY(sq) {
    const f = FILES.indexOf(sq[0])
    const r = parseInt(sq[1], 10) - 1
    return this.opts.orientation === 'w' ? [f, 7 - r] : [7 - f, r]
  }
  xyToSq(x, y) {
    if (x < 0 || x > 7 || y < 0 || y > 7) return null
    return this.opts.orientation === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1)
  }
  pointToSq(clientX, clientY) {
    const r = this.el.getBoundingClientRect()
    const x = Math.floor(((clientX - r.left) / r.width) * 8)
    const y = Math.floor(((clientY - r.top) / r.height) * 8)
    return this.xyToSq(x, y)
  }

  layoutSquares() {
    const kids = this.sqLayer.children
    this.squares = {}
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const el = kids[y * 8 + x]
        const sq = this.xyToSq(x, y)
        const f = FILES.indexOf(sq[0])
        const r = parseInt(sq[1], 10) - 1
        const light = (f + r) % 2 === 1
        el.className = 'sq ' + (light ? 'light' : 'dark')
        el.dataset.sq = sq
        el.innerHTML = ''
        if (this.opts.coords) {
          if (x === 0) {
            const c = document.createElement('span')
            c.className = 'coord rank'
            c.textContent = sq[1]
            el.appendChild(c)
          }
          if (y === 7) {
            const c = document.createElement('span')
            c.className = 'coord file'
            c.textContent = sq[0]
            el.appendChild(c)
          }
        }
        this.squares[sq] = el
      }
    }
    this.el.dataset.orient = this.opts.orientation
  }

  setOrientation(o) {
    if (o === this.opts.orientation) return
    this.opts.orientation = o
    this.layoutSquares()
    this.placeAll(false)
    this.renderMarks()
    this.renderArrows()
    this.renderBadges()
  }
  flip() {
    this.setOrientation(this.opts.orientation === 'w' ? 'b' : 'w')
  }
  get orientation() {
    return this.opts.orientation
  }
  setCoords(on) {
    this.opts.coords = on
    this.layoutSquares()
    this.renderMarks()
  }

  // --- pieces ---------------------------------------------------------------
  pieceEl(code) {
    const p = document.createElement('div')
    p.className = 'pc ' + code
    return p
  }
  placeEl(el, sq) {
    const [x, y] = this.sqToXY(sq)
    el.style.transform = `translate(${x * 100}%, ${y * 100}%)`
  }
  placeAll() {
    for (const sq in this.pieces) this.placeEl(this.pieces[sq], sq)
  }

  /**
   * Set the position. opts: {lastMove:[from,to], animate, check:bool}
   */
  setPosition(fen, opts = {}) {
    const animate = opts.animate !== false && this.opts.animation > 0
    const next = fenToMap(fen)
    const prev = this.map
    this.fen = fen
    this.map = next
    this.lastMove = opts.lastMove || null
    // diff
    const keepOld = {}
    for (const sq in this.pieces) if (prev[sq] === next[sq]) keepOld[sq] = this.pieces[sq]
    const removed = Object.keys(this.pieces).filter((sq) => !(sq in keepOld))
    const added = Object.keys(next).filter((sq) => !(sq in keepOld))
    const newPieces = { ...keepOld }
    const used = new Set()
    const pcLayer = this.pcLayer
    if (!animate) pcLayer.classList.add('no-anim')
    for (const sq of added) {
      const code = next[sq]
      // find a removed element with the same code (moved piece), nearest
      let bestSq = null
      let bestD = 99
      for (const r of removed) {
        if (used.has(r) || prev[r] !== code) continue
        const [x1, y1] = this.sqToXY(r)
        const [x2, y2] = this.sqToXY(sq)
        const d = Math.abs(x1 - x2) + Math.abs(y1 - y2)
        const pref = this.lastMove && r === this.lastMove[0] ? -10 : 0
        if (d + pref < bestD) {
          bestD = d + pref
          bestSq = r
        }
      }
      if (bestSq) {
        used.add(bestSq)
        const el = this.pieces[bestSq]
        newPieces[sq] = el
        el.classList.remove('fading')
        if (animate) el.classList.add('moving')
        this.placeEl(el, sq)
      } else {
        const el = this.pieceEl(code)
        this.placeEl(el, sq)
        pcLayer.appendChild(el)
        newPieces[sq] = el
      }
    }
    for (const r of removed) {
      if (used.has(r)) continue
      const el = this.pieces[r]
      if (!el) continue
      if (animate) {
        el.classList.add('fading')
        setTimeout(() => el.remove(), this.opts.animation + 40)
      } else el.remove()
    }
    this.pieces = newPieces
    if (!animate) {
      void pcLayer.offsetWidth
      pcLayer.classList.remove('no-anim')
    } else {
      setTimeout(() => {
        for (const sq in this.pieces) this.pieces[sq].classList.remove('moving')
      }, this.opts.animation + 30)
    }
    // check
    this.checkSq = null
    if (opts.check !== false) {
      try {
        const c = new Chess(fen)
        if (c.inCheck()) {
          const k = c.findPiece({ type: 'k', color: c.turn() })
          this.checkSq = k && k[0]
        }
      } catch (e) {
        /* invalid fen for chess.js (e.g. lesson diagrams) */
      }
    }
    this.selected = null
    this.renderMarks()
    this.el.classList.toggle('blindfold', !!this.opts.blindfold)
  }

  setMovable(color, dests) {
    this.movable = { color, dests: dests || new Map() }
    if (this.selected && !this.movable.dests.has(this.selected)) this.selected = null
    this.renderMarks()
  }

  /** Compute dests from a FEN with chess.js and enable moves for `color`. */
  enableMoves(fen, color) {
    const dests = new Map()
    try {
      const c = new Chess(fen)
      if (!color || c.turn() === color) {
        for (const m of c.moves({ verbose: true })) {
          if (!dests.has(m.from)) dests.set(m.from, [])
          dests.get(m.from).push(m.to)
        }
      }
    } catch (e) {}
    this.setMovable(color || 'both', dests)
  }

  disableMoves() {
    this.setMovable(null, new Map())
  }

  // --- marks (square highlights) -------------------------------------------
  setHighlights(list) {
    this.highlights = list || []
    this.renderMarks()
  }

  renderMarks() {
    for (const sq in this.squares) {
      const el = this.squares[sq]
      el.classList.remove('lm', 'sel', 'chk', 'dest', 'dest-cap', 'hl', 'hover', 'mk')
      el.style.removeProperty('--hl')
      el.style.removeProperty('--mk')
      delete el.dataset.hl
    }
    if (this.lastMove) {
      for (const s of this.lastMove) this.squares[s] && this.squares[s].classList.add('lm')
    }
    if (this.checkSq && this.squares[this.checkSq]) this.squares[this.checkSq].classList.add('chk')
    for (const h of this.highlights) {
      const el = this.squares[h.sq]
      if (!el) continue
      el.classList.add('hl')
      el.style.setProperty('--hl', h.color || 'var(--hl-default)')
    }
    // squares marked by the user (right click)
    for (const u of this.userShapes) {
      if (u.to) continue
      const el = this.squares[u.sq]
      if (!el) continue
      el.classList.add('mk')
      el.style.setProperty('--mk', MARK_COLORS[u.color] || MARK_COLORS.user)
    }
    if (this.selected) {
      this.squares[this.selected] && this.squares[this.selected].classList.add('sel')
      if (this.opts.showDests) {
        for (const d of this.movable.dests.get(this.selected) || []) {
          const el = this.squares[d]
          if (!el) continue
          el.classList.add(this.map[d] ? 'dest-cap' : 'dest')
        }
      }
    }
  }

  // --- arrows, circles, badges ----------------------------------------------
  setArrows(list) {
    this.arrows = list || []
    this.renderArrows()
  }
  setCircles(list) {
    this.circles = list || []
    this.renderArrows()
  }
  setBadges(list) {
    this.badges = list || []
    this.renderBadges()
  }
  clearShapes() {
    this.arrows = []
    this.circles = []
    this.userShapes = []
    this.renderArrows()
    this.renderMarks()
  }

  center(sq) {
    const [x, y] = this.sqToXY(sq)
    return [x * 100 + 50, y * 100 + 50]
  }

  arrowPath(from, to) {
    const [x1, y1] = this.center(from)
    const [x2, y2] = this.center(to)
    const dx = x2 - x1
    const dy = y2 - y1
    const adx = Math.abs(dx)
    const ady = Math.abs(dy)
    const knight = (adx === 100 && ady === 200) || (adx === 200 && ady === 100)
    const head = 26
    if (knight) {
      // go along the longer axis first
      const mx = adx > ady ? x2 : x1
      const my = adx > ady ? y1 : y2
      const ex = x2 - Math.sign(x2 - mx) * head
      const ey = y2 - Math.sign(y2 - my) * head
      const sx = x1 + (mx !== x1 ? Math.sign(mx - x1) * 20 : 0)
      const sy = y1 + (my !== y1 ? Math.sign(my - y1) * 20 : 0)
      return { d: `M${sx},${sy} L${mx},${my} L${ex},${ey}`, tip: [x2, y2], dir: [Math.sign(x2 - mx), Math.sign(y2 - my)] }
    }
    const len = Math.hypot(dx, dy)
    const ux = dx / len
    const uy = dy / len
    const sx = x1 + ux * 20
    const sy = y1 + uy * 20
    const ex = x2 - ux * head
    const ey = y2 - uy * head
    return { d: `M${sx},${sy} L${ex},${ey}`, tip: [x2, y2], dir: [ux, uy] }
  }

  renderArrows() {
    const svg = this.svg
    while (svg.firstChild) svg.removeChild(svg.firstChild)
    const all = [...this.arrows, ...this.userShapes.filter((s) => s.to)]
    const circles = this.circles
    const ns = 'http://www.w3.org/2000/svg'
    for (const c of circles) {
      const [cx, cy] = this.center(c.sq)
      if (c.shape === 'star') {
        const pts = []
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 15 : 36
          const a = -Math.PI / 2 + (i * Math.PI) / 5
          pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + 3 + r * Math.sin(a)).toFixed(1)}`)
        }
        const st = document.createElementNS(ns, 'polygon')
        st.setAttribute('points', pts.join(' '))
        st.setAttribute('fill', '#f2c230')
        st.setAttribute('stroke', '#8a6410')
        st.setAttribute('stroke-width', 3)
        st.setAttribute('stroke-linejoin', 'round')
        svg.appendChild(st)
        continue
      }
      const e = document.createElementNS(ns, 'circle')
      e.setAttribute('cx', cx)
      e.setAttribute('cy', cy)
      e.setAttribute('r', 44)
      e.setAttribute('fill', 'none')
      e.setAttribute('stroke', ARROW_COLORS[c.color] || c.color || ARROW_COLORS.user)
      e.setAttribute('stroke-width', 7)
      e.setAttribute('opacity', c.opacity ?? 0.85)
      svg.appendChild(e)
    }
    for (const a of all) {
      if (!a.from || !a.to || a.from === a.to) continue
      const color = ARROW_COLORS[a.color] || a.color || ARROW_COLORS.user
      const { d, tip, dir } = this.arrowPath(a.from, a.to)
      const g = document.createElementNS(ns, 'g')
      g.setAttribute('opacity', a.opacity ?? 0.82)
      const path = document.createElementNS(ns, 'path')
      path.setAttribute('d', d)
      path.setAttribute('stroke', color)
      path.setAttribute('stroke-width', a.width || 17)
      path.setAttribute('stroke-linecap', 'round')
      path.setAttribute('stroke-linejoin', 'round')
      path.setAttribute('fill', 'none')
      g.appendChild(path)
      // arrow head as a triangle at the tip
      const [tx, ty] = tip
      const [ux, uy] = dir
      const len = Math.hypot(ux, uy) || 1
      const nx = ux / len
      const ny = uy / len
      const bx = tx - nx * 38
      const by = ty - ny * 38
      const px = -ny
      const py = nx
      const w = 24
      const tri = document.createElementNS(ns, 'polygon')
      tri.setAttribute('points', `${tx - nx * 6},${ty - ny * 6} ${bx + px * w},${by + py * w} ${bx - px * w},${by - py * w}`)
      tri.setAttribute('fill', color)
      g.appendChild(tri)
      svg.appendChild(g)
    }
  }

  renderBadges() {
    this.badgeLayer.innerHTML = ''
    for (const b of this.badges) {
      const [x, y] = this.sqToXY(b.sq)
      const el = document.createElement('div')
      el.className = 'cb-badge cls-' + b.kind
      el.style.left = `${(x + 1) * 12.5}%`
      el.style.top = `${y * 12.5}%`
      el.innerHTML = b.html || ''
      el.title = b.title || ''
      this.badgeLayer.appendChild(el)
    }
  }

  // --- interaction ------------------------------------------------------------
  canMoveFrom(sq) {
    if (!this.opts.interactive || !this.movable.color) return false
    const code = this.map[sq]
    if (!code) return false
    if (this.movable.color !== 'both' && code[0] !== this.movable.color) return false
    return this.movable.dests.has(sq)
  }

  isDest(from, to) {
    return (this.movable.dests.get(from) || []).includes(to)
  }

  select(sq) {
    this.selected = sq
    this.renderMarks()
    this.opts.onSelect && this.opts.onSelect(sq)
  }

  tryMove(from, to) {
    if (!this.isDest(from, to)) return false
    const code = this.map[from]
    const isPromo = code && code[1] === 'P' && (to[1] === '8' || to[1] === '1')
    if (isPromo && !this.opts.autoQueen) {
      this.askPromotion(from, to)
      return true
    }
    this.selected = null
    this.renderMarks()
    this.opts.onMove && this.opts.onMove(from, to, isPromo ? 'q' : undefined)
    return true
  }

  askPromotion(from, to) {
    const color = this.map[from][0]
    const [x, y] = this.sqToXY(to)
    const down = y === 0
    const layer = this.promoLayer
    layer.innerHTML = ''
    layer.hidden = false
    PROMO_ORDER.forEach((p, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'promo-choice'
      b.style.left = `${x * 12.5}%`
      b.style.top = `${(down ? y + i : y - i) * 12.5}%`
      b.setAttribute('aria-label', { q: 'Dama', n: 'Caballo', r: 'Torre', b: 'Alfil' }[p])
      const pc = this.pieceEl(color + p.toUpperCase())
      pc.style.transform = 'none'
      b.appendChild(pc)
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        layer.hidden = true
        this.selected = null
        this.renderMarks()
        this.opts.onMove && this.opts.onMove(from, to, p)
      })
      layer.appendChild(b)
    })
    const cancel = (e) => {
      if (e.target.closest && e.target.closest('.promo-choice')) return
      layer.hidden = true
      this.selected = null
      this.renderMarks()
      layer.removeEventListener('pointerdown', cancel)
    }
    layer.addEventListener('pointerdown', cancel)
  }

  bindEvents() {
    const el = this.el
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    let drag = null
    let shapeStart = null
    const onDown = (e) => {
      if (!this.promoLayer.hidden) return
      const sq = this.pointToSq(e.clientX, e.clientY)
      if (!sq) return
      if (e.button === 2) {
        if (this.opts.drawable) shapeStart = { sq, color: e.shiftKey ? 'green' : e.altKey ? 'blue' : e.ctrlKey || e.metaKey ? 'yellow' : 'user' }
        return
      }
      if (e.button !== 0) return
      if (this.userShapes.length) {
        this.userShapes = []
        this.renderArrows()
        this.renderMarks()
        this.opts.onShapes && this.opts.onShapes([])
      }
      // click-to-move onto a destination
      if (this.selected && this.selected !== sq && this.isDest(this.selected, sq)) {
        this.tryMove(this.selected, sq)
        return
      }
      if (this.canMoveFrom(sq)) {
        e.preventDefault()
        const pieceEl = this.pieces[sq]
        const rect = el.getBoundingClientRect()
        drag = { from: sq, el: pieceEl, rect, startX: e.clientX, startY: e.clientY, moved: false, wasSelected: this.selected === sq, pointerId: e.pointerId }
        this.select(sq)
        // like chess.com: the piece jumps under the pointer, centred, as soon as you press
        followPointer(drag, e.clientX, e.clientY)
        try {
          el.setPointerCapture(e.pointerId)
        } catch (x) {}
      } else {
        if (this.selected) {
          this.selected = null
          this.renderMarks()
        }
      }
    }
    // Centre the dragged piece on the pointer. The lift (scale) goes in the same
    // transform, after the translation: a separate CSS `scale` would also scale the
    // translation and the piece would drift away from the pointer.
    const followPointer = (d, x, y) => {
      if (!d.el) return
      const r = d.rect
      const size = r.width / 8
      d.el.classList.add('dragging')
      d.el.style.transform = `translate(${x - r.left - size / 2}px, ${y - r.top - size / 2}px) scale(1.12)`
    }
    const onMoveEvt = (e) => {
      if (!drag) return
      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      drag.moved = true
      followPointer(drag, e.clientX, e.clientY)
      const over = this.pointToSq(e.clientX, e.clientY)
      for (const s in this.squares) this.squares[s].classList.toggle('hover', s === over && this.isDest(drag.from, s))
    }
    const onUp = (e) => {
      if (shapeStart && e.button === 2) {
        const sq = this.pointToSq(e.clientX, e.clientY)
        if (sq) this.toggleUserShape(shapeStart.sq, sq, shapeStart.color)
        shapeStart = null
        return
      }
      if (!drag) return
      const d = drag
      drag = null
      try {
        el.releasePointerCapture(d.pointerId)
      } catch (x) {}
      for (const s in this.squares) this.squares[s].classList.remove('hover')
      if (d.el) d.el.classList.remove('dragging')
      const to = this.pointToSq(e.clientX, e.clientY)
      if (d.moved) {
        if (to && to !== d.from && this.isDest(d.from, to)) {
          // put the piece visually on the target immediately
          if (d.el) {
            d.el.classList.add('no-anim-once')
            this.placeEl(d.el, to)
            setTimeout(() => d.el.classList.remove('no-anim-once'), 30)
          }
          this.tryMove(d.from, to)
        } else {
          if (d.el) this.placeEl(d.el, d.from)
        }
      } else {
        // a click, not a drag: the piece goes back to its square
        if (d.el) this.placeEl(d.el, d.from)
        if (d.wasSelected) {
          // second click on the same piece: deselect
          this.selected = null
          this.renderMarks()
        }
      }
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMoveEvt)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', () => {
      if (drag && drag.el) {
        drag.el.classList.remove('dragging')
        this.placeEl(drag.el, drag.from)
      }
      drag = null
    })
  }

  toggleUserShape(from, to, color) {
    const same = (s) => s.from === from && (s.to || null) === (from === to ? null : to)
    const idx = this.userShapes.findIndex(same)
    // same shape again: removes it; same shape with another colour: recolours it
    if (idx >= 0 && this.userShapes[idx].color !== color) this.userShapes[idx].color = color
    else if (idx >= 0) this.userShapes.splice(idx, 1)
    else if (from === to) this.userShapes.push({ sq: from, from, color })
    else this.userShapes.push({ from, to, color })
    this.renderArrows()
    this.renderMarks()
    this.opts.onShapes && this.opts.onShapes(this.userShapes)
  }

  setOption(k, v) {
    this.opts[k] = v
    if (k === 'coords') this.layoutSquares()
    if (k === 'blindfold') this.el.classList.toggle('blindfold', !!v)
    this.renderMarks()
  }

  destroy() {
    this.el.innerHTML = ''
    this.el.classList.remove('cb')
  }
}
