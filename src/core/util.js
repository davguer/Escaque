// Small DOM and misc helpers.

/** h('div.class#id', {attrs, on:{click}}, children...) */
/** Exposes internal state to automated tests through window.__escaque. */
export function debugHook(key, value) {
  try {
    if (typeof window !== 'undefined' && window.__escaque) window.__escaque[key] = value
  } catch (e) {}
}

export function h(tag, attrs, ...children) {
  let [name, ...rest] = tag.split(/(?=[.#])/)
  const el = document.createElement(name || 'div')
  for (const r of rest) {
    if (r[0] === '.') el.classList.add(r.slice(1))
    else if (r[0] === '#') el.id = r.slice(1)
  }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs)
    attrs = null
  }
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k]
      if (v == null || v === false) continue
      if (k === 'on') {
        for (const ev in v) el.addEventListener(ev, v[ev])
      } else if (k === 'style' && typeof v === 'object') {
        for (const s in v) {
          if (s.startsWith('--')) el.style.setProperty(s, v[s])
          else el.style[s] = v[s]
        }
      } else if (k === 'class') {
        el.className = (el.className ? el.className + ' ' : '') + v
      } else if (k === 'html') {
        el.innerHTML = v
      } else if (k === 'text') {
        el.textContent = v
      } else if (k === 'dataset') {
        for (const d in v) el.dataset[d] = v[d]
      } else if (k in el && typeof v !== 'string' && k !== 'list') {
        el[k] = v
      } else {
        el.setAttribute(k, v === true ? '' : v)
      }
    }
  }
  append(el, children)
  return el
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue
    if (Array.isArray(c)) append(el, c)
    else if (c instanceof Node) el.appendChild(c)
    else el.appendChild(document.createTextNode(String(c)))
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild)
  return el
}

export function svgEl(markup) {
  const t = document.createElement('template')
  t.innerHTML = markup.trim()
  return t.content.firstChild
}

export function debounce(fn, ms) {
  let t
  return (...a) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...a), ms)
  }
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

export function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function todayStr(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function daysBetween(a, b) {
  const da = new Date(a + 'T00:00:00')
  const db = new Date(b + 'T00:00:00')
  return Math.round((db - da) / 86400000)
}

export function fmtDate(ts) {
  const d = new Date(ts)
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtDateTime(ts) {
  const d = new Date(ts)
  return d.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function fmtClock(ms) {
  if (ms == null) return '–'
  ms = Math.max(0, ms)
  const totalS = ms / 1000
  if (totalS < 20) {
    const s = Math.floor(totalS)
    const tenth = Math.floor((ms % 1000) / 100)
    return `0:${String(s).padStart(2, '0')},${tenth}`
  }
  const m = Math.floor(totalS / 60)
  const s = Math.floor(totalS % 60)
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function clamp(x, a, b) {
  return Math.max(a, Math.min(b, x))
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Very small, safe markdown (bold, italics, lists, paragraphs) to DOM. */
export function mdToDom(text) {
  const root = document.createElement('div')
  const lines = String(text || '').replace(/\r/g, '').split('\n')
  let list = null
  let listType = null
  let para = []
  const inline = (s, parent) => {
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
    let last = 0
    let m
    while ((m = re.exec(s))) {
      if (m.index > last) parent.appendChild(document.createTextNode(s.slice(last, m.index)))
      const tok = m[0]
      if (tok.startsWith('**')) parent.appendChild(h('strong', tok.slice(2, -2)))
      else if (tok.startsWith('`')) parent.appendChild(h('code', tok.slice(1, -1)))
      else parent.appendChild(h('em', tok.slice(1, -1)))
      last = m.index + tok.length
    }
    if (last < s.length) parent.appendChild(document.createTextNode(s.slice(last)))
  }
  const flushPara = () => {
    if (para.length) {
      const p = document.createElement('p')
      inline(para.join(' '), p)
      root.appendChild(p)
      para = []
    }
  }
  const flushList = () => {
    if (list) {
      root.appendChild(list)
      list = null
      listType = null
    }
  }
  let quote = null
  const flushQuote = () => {
    if (quote) {
      const bq = document.createElement('blockquote')
      bq.className = 'callout'
      const p = document.createElement('p')
      inline(quote.join(' '), p)
      bq.appendChild(p)
      root.appendChild(bq)
      quote = null
    }
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    const bq = line.match(/^>\s?(.*)$/)
    if (bq) {
      flushPara()
      flushList()
      ;(quote = quote || []).push(bq[1])
      continue
    }
    flushQuote()
    const ul = line.match(/^\s*[-*•]\s+(.*)$/)
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const hd = line.match(/^#{1,4}\s+(.*)$/)
    if (hd) {
      flushPara()
      flushList()
      const s = document.createElement('p')
      const b = document.createElement('strong')
      inline(hd[1], b)
      s.appendChild(b)
      root.appendChild(s)
    } else if (ul || ol) {
      flushPara()
      const type = ul ? 'ul' : 'ol'
      if (!list || listType !== type) {
        flushList()
        list = document.createElement(type)
        listType = type
      }
      const li = document.createElement('li')
      inline((ul || ol)[1], li)
      list.appendChild(li)
    } else if (!line.trim()) {
      flushPara()
      flushList()
    } else {
      flushList()
      para.push(line.trim())
    }
  }
  flushQuote()
  flushPara()
  flushList()
  return root
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`
}
