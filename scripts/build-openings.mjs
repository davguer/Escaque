// Build data/openings.json from lichess-org/chess-openings (CC0).
// Output: { lines: [[eco, nameEs, nameEn, uci]], book: [hash12...], named: {hash12: lineIdx} }
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from '../vendor/chess.mjs'
import { openingNameEs } from './opening-names.mjs'

const SRC = '/home/claude/ext/openings'
const files = ['a', 'b', 'c', 'd', 'e'].map((x) => `${SRC}/${x}.tsv`)
const lines = []
for (const f of files) {
  const rows = readFileSync(f, 'utf8').split('\n').slice(1).filter(Boolean)
  for (const r of rows) {
    const [eco, name, pgn] = r.split('\t')
    lines.push({ eco, name, pgn })
  }
}

const book = new Set()
const named = {}
const out = []
let moves = 0
for (const l of lines) {
  const c = new Chess()
  const sans = l.pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/)
  const uci = []
  let ok = true
  for (const s of sans) {
    let m
    try {
      m = c.move(s)
    } catch (e) {
      ok = false
      break
    }
    uci.push(m.from + m.to + (m.promotion || ''))
    book.add(c.hash().padStart(16, '0').slice(0, 12))
    moves++
  }
  if (!ok) {
    console.error('bad line', l)
    continue
  }
  const idx = out.length
  out.push([l.eco, openingNameEs(l.name), l.name, uci.join(' ')])
  const h = c.hash().padStart(16, '0').slice(0, 12)
  // keep the shortest line as canonical name for that position
  if (!(h in named) || out[named[h]][3].split(' ').length > uci.length) named[h] = idx
}

const data = { lines: out, book: [...book], named }
writeFileSync(fileURLToPath(new URL('../data/openings.json', import.meta.url)), JSON.stringify(data))
console.log('lines', out.length, 'book positions', book.size, 'moves', moves)
// show some translations
const sample = [
  'Sicilian Defense: Najdorf Variation, English Attack',
  'Italian Game: Two Knights Defense, Fried Liver Attack',
  'Ruy Lopez: Berlin Defense, Rio Gambit Accepted',
  "Queen's Gambit Declined: Exchange Variation, Positional Variation",
  'French Defense: Advance Variation, Paulsen Attack',
  'Caro-Kann Defense: Panov Attack, Main Line',
  "King's Indian Defense: Orthodox Variation, Classical System",
  'London System',
  "Queen's Indian Defense, with e3",
  'English Opening: Symmetrical Variation, Hedgehog Defense',
]
for (const s of sample) console.log(s, '=>', openingNameEs(s))
