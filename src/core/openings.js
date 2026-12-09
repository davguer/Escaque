// Opening book and names (lichess-org/chess-openings, CC0).
import { Chess, posKey, playUci } from './chess.js'

const JOKES = /Bongcloud|Fried Fox|Creepy Crawly|Lemming|Paleface|Gunderam|Amazon Attack|Halloween|Pterodactyl|Rat Defense|Barnes|Grob|Kádas|Amar Opening|Global Opening|Ware|Durkin|Sodium|Clemenz|Mieses|Van Geet|Saragossa|Valencia|Anderssen's Opening|Basque|Irish Gambit|Wade|Duras|Canard|Kangaroo|Hippopotamus|Lion Defense|Borg|Vulture|Zaire|Australian|Montevideo|Mexican|Czech|Dresden|Döry|Carr|Goldsmith|Horwitz|Polish|Englund|Elephant|St\. George|Owen|Nimzowitsch Defense|Ponziani: Jaenisch/

let data = null
let loading = null
let trie = null
let book = null

export function setOpeningsData(d) {
  data = d
  book = new Set(d.book)
  trie = null
}

export function loadOpenings(url = 'data/openings.json') {
  if (data) return Promise.resolve(data)
  if (!loading) {
    loading = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('openings ' + r.status)
        return r.json()
      })
      .then((d) => {
        setOpeningsData(d)
        return d
      })
      .catch((e) => {
        loading = null
        throw e
      })
  }
  return loading
}

export function openingsReady() {
  return !!data
}

export function bookSet() {
  return book
}

/** Lines as objects. */
export function lines() {
  return data ? data.lines.map(([eco, es, en, uci], i) => ({ i, eco, es, en, uci: uci.split(' ') })) : []
}

function buildTrie() {
  trie = new Map()
  data.lines.forEach(([eco, es, en, uciStr], idx) => {
    const uci = uciStr.split(' ')
    const sensible = !JOKES.test(en)
    let key = ''
    for (let i = 0; i < uci.length; i++) {
      let node = trie.get(key)
      if (!node) {
        node = new Map()
        trie.set(key, node)
      }
      const e = node.get(uci[i]) || { uci: uci[i], n: 0, sensible: 0, lines: [] }
      e.n++
      if (sensible) e.sensible++
      if (i === uci.length - 1) e.lines.push(idx)
      node.set(uci[i], e)
      key = key ? key + ' ' + uci[i] : uci[i]
    }
  })
}

/** Book continuations after a move sequence: [{uci, n}] (sensible lines only). */
export function bookNext(history) {
  if (!data) return []
  if (!trie) buildTrie()
  const node = trie.get(history.join(' '))
  if (!node) return []
  return [...node.values()].filter((e) => e.sensible > 0).map((e) => ({ uci: e.uci, n: e.sensible }))
}

/** All continuations (explorer): [{uci, n, lineIdx[]}] */
export function explorerNext(history) {
  if (!data) return []
  if (!trie) buildTrie()
  const node = trie.get(history.join(' '))
  if (!node) return []
  return [...node.values()].sort((a, b) => b.n - a.n)
}

export function lineAt(i) {
  if (!data) return null
  const [eco, es, en, uci] = data.lines[i]
  return { i, eco, es, en, uci: uci.split(' ') }
}

/** Name of the opening for a list of position keys (walk backwards). */
export function nameForKeys(keys) {
  if (!data) return null
  for (let i = keys.length - 1; i >= 0; i--) {
    const idx = data.named[keys[i]]
    if (idx != null) {
      const [eco, es, en] = data.lines[idx]
      return { eco, es, en, ply: i }
    }
  }
  return null
}

/** Opening name for a game given its UCI moves. */
export function openingOf(moves, startFen) {
  if (!data) return null
  if (startFen && !startFen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')) return null
  const c = new Chess()
  const keys = [posKey(c)]
  for (const u of moves.slice(0, 40)) {
    if (!playUci(c, u)) break
    keys.push(posKey(c))
  }
  return nameForKeys(keys)
}

/** Search lines by (Spanish or English) name. */
export function searchLines(q, limit = 40) {
  if (!data) return []
  const n = q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  const out = []
  for (let i = 0; i < data.lines.length && out.length < limit; i++) {
    const [eco, es, en] = data.lines[i]
    const hay = (es + ' ' + en + ' ' + eco).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    if (hay.includes(n)) out.push(lineAt(i))
  }
  return out
}
