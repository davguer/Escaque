/*
 * Hand-written PGN parser that produces the same tree shape as the
 * peggy-generated parser chess.js normally uses (headers, root, result).
 * Each node: { move?, suffixAnnotation?, nags, comment?, variations }.
 * node.variations[0] is the main continuation; variations[1..] are
 * alternative lines (root nodes without a move).
 */

type PgnNode = {
  move?: string
  suffixAnnotation?: string
  nags: number[]
  comment?: string
  variations: PgnNode[]
}

type ParsedPgn = {
  headers: Record<string, string>
  root: PgnNode
  result?: string
}

const RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*'])

class Parser {
  s: string
  i = 0
  constructor(s: string) {
    this.s = s.replace(/^﻿/, '')
  }
  ws() {
    while (this.i < this.s.length && /[\s]/.test(this.s[this.i])) this.i++
  }
  peek() {
    return this.s[this.i]
  }
  headers(): Record<string, string> {
    const out: Record<string, string> = {}
    for (;;) {
      this.ws()
      if (this.peek() !== '[') break
      const end = this.s.indexOf(']', this.i)
      if (end < 0) break
      const body = this.s.slice(this.i + 1, end)
      const m = body.match(/^\s*([A-Za-z0-9_]+)\s*"([\s\S]*)"\s*$/)
      if (m) out[m[1]] = m[2].replace(/\\"/g, '"')
      this.i = end + 1
    }
    return out
  }
  comment(): string | null {
    this.ws()
    const c = this.peek()
    if (c === '{') {
      const end = this.s.indexOf('}', this.i)
      const stop = end < 0 ? this.s.length : end
      const text = this.s.slice(this.i + 1, stop).replace(/[\r\n]+/g, ' ')
      this.i = stop + 1
      return text
    }
    if (c === ';') {
      let j = this.i + 1
      while (j < this.s.length && this.s[j] !== '\n' && this.s[j] !== '\r') j++
      const text = this.s.slice(this.i + 1, j).trim()
      this.i = j
      return text
    }
    return null
  }
  comments(): string | null {
    let acc: string | null = null
    for (;;) {
      const c = this.comment()
      if (c === null) break
      acc = acc === null ? c : acc + ' ' + c
    }
    return acc
  }
  // Parse a line until ')' or end of input or a result marker.
  line(): { root: PgnNode; result?: string; trailing?: string } {
    const root: PgnNode = { nags: [], variations: [] }
    const lead = this.comments()
    if (lead !== null) root.comment = lead
    let parent = root
    let result: string | undefined
    for (;;) {
      this.ws()
      if (this.i >= this.s.length) break
      const c = this.peek()
      if (c === ')') break
      if (c === '(') {
        // variation on the last move: alternative to `parent`'s move.
        this.i++
        const v = this.line().root
        this.ws()
        if (this.peek() === ')') this.i++
        // attach as alternative to the last played move: it belongs to
        // the parent of `parent`. We keep a pointer list for that.
        const holder = (parent as any).__parent as PgnNode | undefined
        if (holder) holder.variations.push(v)
        continue
      }
      if (c === '{' || c === ';') {
        const cm = this.comments()
        if (cm !== null) parent.comment = parent.comment ? parent.comment + ' ' + cm : cm
        continue
      }
      if (c === '$') {
        const m = this.s.slice(this.i).match(/^\$(\d+)/)
        if (m) {
          parent.nags.push(parseInt(m[1], 10))
          this.i += m[0].length
          continue
        }
        this.i++
        continue
      }
      // read a token
      const m = this.s.slice(this.i).match(/^[^\s(){};$]+/)
      if (!m) {
        this.i++
        continue
      }
      let tok = m[0]
      this.i += tok.length
      if (RESULTS.has(tok)) {
        result = tok
        const tc = this.comments()
        if (tc !== null) parent.comment = parent.comment ? parent.comment + ' ' + tc : tc
        break
      }
      // strip move numbers like "12." "12..." possibly glued to the move "12.e4"
      const num = tok.match(/^\d+\.+/)
      if (num) {
        tok = tok.slice(num[0].length)
        if (!tok) continue
      }
      if (/^\.+$/.test(tok)) continue
      if (tok === 'e.p.') continue
      let suffix: string | undefined
      const sm = tok.match(/([!?]{1,2})$/)
      if (sm) {
        suffix = sm[1]
        tok = tok.slice(0, -sm[1].length)
      }
      if (!tok) continue
      if (!/^(O-O-O|O-O|0-0-0|0-0|[a-zA-Z][a-zA-Z1-8\-=]*)[+#]?$/.test(tok)) continue
      const node: PgnNode = { move: tok, nags: [], variations: [] }
      if (suffix) node.suffixAnnotation = suffix
      ;(node as any).__parent = parent
      // the main continuation always arrives before its alternatives
      parent.variations.unshift(node)
      parent = node
    }
    return { root, result }
  }
}

function strip(node: PgnNode) {
  delete (node as any).__parent
  node.variations.forEach(strip)
}

export function parse(pgn: string): ParsedPgn {
  const p = new Parser(pgn)
  const headers = p.headers()
  const { root, result } = p.line()
  strip(root)
  return { headers, root, result }
}
