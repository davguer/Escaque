// UCI protocol wrapper usable with a Web Worker (browser) or a child
// process (Node tests). A transport exposes send(line) and calls
// onLine(line) for every engine output line.

export function parseInfo(line) {
  const t = line.split(' ')
  const info = {}
  for (let i = 1; i < t.length; i++) {
    const k = t[i]
    switch (k) {
      case 'depth':
      case 'seldepth':
      case 'multipv':
      case 'nodes':
      case 'nps':
      case 'time':
      case 'hashfull':
        info[k] = parseInt(t[++i], 10)
        break
      case 'score': {
        const type = t[++i]
        const v = parseInt(t[++i], 10)
        info.score = type === 'mate' ? { mate: v } : { cp: v }
        if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') {
          info.bound = t[++i]
        }
        break
      }
      case 'wdl':
        info.wdl = [parseInt(t[++i], 10), parseInt(t[++i], 10), parseInt(t[++i], 10)]
        break
      case 'pv':
        info.pv = t.slice(i + 1)
        i = t.length
        break
      case 'currmove':
      case 'currmovenumber':
        i++
        break
      default:
        break
    }
  }
  return info
}

export class UciEngine {
  constructor(transport, opts = {}) {
    this.t = transport
    this.name = opts.name || 'engine'
    this.listeners = new Set()
    this.queue = []
    this.current = null
    this.options = {}
    this.ready = false
    this.id = ''
    this.t.onLine = (l) => this._onLine(l)
  }

  _onLine(line) {
    if (typeof line !== 'string') return
    line = line.trim()
    if (!line) return
    if (line.startsWith('id name')) this.id = line.slice(8)
    for (const fn of [...this.listeners]) fn(line)
    const cur = this.current
    if (!cur) return
    if (line.startsWith('info') && line.includes(' pv ')) {
      const info = parseInfo(line)
      if (info.bound) return
      const k = info.multipv || 1
      cur.lines[k - 1] = { ...info, multipv: k }
      if (cur.onInfo) {
        try {
          cur.onInfo(cur.lines.filter(Boolean), info)
        } catch (e) {
          console.error(e)
        }
      }
    } else if (line.startsWith('bestmove')) {
      const p = line.split(' ')
      const res = { bestmove: p[1] === '(none)' ? null : p[1], ponder: p[3] || null, lines: cur.lines.filter(Boolean) }
      this.current = null
      cur.resolve(res)
      this._next()
    }
  }

  send(cmd) {
    this.t.send(cmd)
  }

  waitFor(pred, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const fn = (l) => {
        if (pred(l)) {
          this.listeners.delete(fn)
          clearTimeout(to)
          resolve(l)
        }
      }
      const to = setTimeout(() => {
        this.listeners.delete(fn)
        reject(new Error('timeout waiting for engine'))
      }, timeout)
      this.listeners.add(fn)
    })
  }

  async init(timeout = 30000) {
    const p = this.waitFor((l) => l === 'uciok', timeout)
    this.send('uci')
    await p
    await this.isReady(timeout)
    this.ready = true
    return this
  }

  async isReady(timeout = 30000) {
    const p = this.waitFor((l) => l === 'readyok', timeout)
    this.send('isready')
    await p
  }

  setOption(name, value) {
    if (this.options[name] === value) return
    this.options[name] = value
    this.send(`setoption name ${name} value ${value}`)
  }

  newGame() {
    this.send('ucinewgame')
  }

  /**
   * Queue a search. Returns a promise for {bestmove, ponder, lines}.
   * opts: {fen, moves, depth, movetime, nodes, multipv, elo, skill, onInfo}
   */
  search(opts) {
    return new Promise((resolve, reject) => {
      const job = { opts, resolve, reject, lines: [], onInfo: opts.onInfo, cancelled: false }
      this.queue.push(job)
      if (!this.current) this._next()
    })
  }

  _next() {
    const job = this.queue.shift()
    if (!job) return
    if (job.cancelled) {
      job.resolve({ bestmove: null, ponder: null, lines: [], cancelled: true })
      return this._next()
    }
    const o = job.opts
    this.current = job
    this.setOption('MultiPV', o.multipv || 1)
    if (o.elo) {
      this.setOption('UCI_LimitStrength', 'true')
      this.setOption('UCI_Elo', Math.max(1320, Math.min(3190, Math.round(o.elo))))
    } else {
      this.setOption('UCI_LimitStrength', 'false')
    }
    this.setOption('Skill Level', o.skill == null ? 20 : o.skill)
    const pos = 'position ' + (o.fen ? 'fen ' + o.fen : 'startpos') + (o.moves && o.moves.length ? ' moves ' + o.moves.join(' ') : '')
    this.send(pos)
    let go = 'go'
    if (o.depth) go += ' depth ' + o.depth
    if (o.movetime) go += ' movetime ' + o.movetime
    if (o.nodes) go += ' nodes ' + o.nodes
    if (o.wtime != null) go += ` wtime ${Math.max(1, o.wtime | 0)} btime ${Math.max(1, o.btime | 0)} winc ${o.winc | 0} binc ${o.binc | 0}`
    if (o.infinite) go += ' infinite'
    if (go === 'go') go += ' depth 12'
    if (o.searchmoves && o.searchmoves.length) go += ' searchmoves ' + o.searchmoves.join(' ')
    this.send(go)
    if (job.cancelled) this.send('stop')
  }

  /** Stop the running search (it still resolves with what it has). */
  stop() {
    if (this.current) this.send('stop')
  }

  /** Cancel everything queued and stop the current search. */
  cancelAll() {
    for (const j of this.queue) j.cancelled = true
    if (this.current) {
      this.current.cancelled = true
      this.send('stop')
    }
  }

  get busy() {
    return !!this.current || this.queue.length > 0
  }
}

/** Convert a UCI score (side-to-move POV) to white POV. */
export function toWhite(score, turn) {
  if (!score) return null
  if (turn === 'w') return { ...score }
  if (score.mate != null) return { mate: -score.mate }
  return { cp: -score.cp }
}

/** Negate a score (switch point of view). */
export function negate(score) {
  if (!score) return null
  if (score.mate != null) return { mate: -score.mate }
  return { cp: -score.cp }
}
