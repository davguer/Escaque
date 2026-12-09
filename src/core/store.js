// Persistence: the viewer's private `db` subtree when the artifact runtime
// offers it (synced across devices), otherwise localStorage, otherwise memory.
import { caps, useCap } from './caps.js'
import { todayStr, daysBetween } from './util.js'

const LS_PROFILE = 'escaque:profile'
const LS_GAMES = 'escaque:games'
const LS_PENDING = 'escaque:pending' // ids of games not yet written to the account

export function defaultProfile() {
  return {
    v: 1,
    createdAt: Date.now(),
    name: '',
    level: null,
    onboarded: false,
    settings: {
      theme: 'system',
      board: 'vinilo',
      pieces: 'cburnett',
      notation: 'fig',
      sound: true,
      animation: 160,
      coords: true,
      showDests: true,
      autoQueen: false,
      analysisDepth: 'normal',
      coachAI: true,
      coachTier: 'default',
      evalBarInGame: false,
    },
    ratings: {
      bot: { r: 800, n: 0, hist: [] },
      puzzle: { r: 900, rd: 300, n: 0, hist: [] },
    },
    stats: { w: 0, d: 0, l: 0, tags: {}, cls: {}, openings: {}, analyzed: 0, selfReasons: {}, selfReview: { n: 0, hit: 0 } },
    placement: null,
    drills: {},
    book: {},
    achievements: {},
    streak: { cur: 0, best: 0, last: null },
    daily: { date: null, puzzles: 0, game: false, review: false, lesson: false, practice: false },
    lessons: {},
    puzzles: { solved: 0, failed: 0, streak: 0, bestStreak: 0, seen: [], srs: {}, rush: {}, sets: [], themes: {} },
    mistakes: [],
    repertoire: {},
    coach: { chat: [] },
  }
}

function deepMerge(target, patch) {
  for (const k in patch) {
    const v = patch[k]
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
      deepMerge(target[k], v)
    } else {
      target[k] = v
    }
  }
  return target
}

/**
 * Deep, mutable copy of JSON data. The artifact database hands out FROZEN
 * snapshots: merging them into the profile as they are made every later in-place
 * change (stats, daily log, seen puzzles…) throw "object is not extensible".
 */
export function plain(x) {
  return x == null ? x : JSON.parse(JSON.stringify(x))
}

/** Resolve or reject like `p`, but reject with {code:'timeout'} after `ms`. */
function withTimeout(p, ms) {
  let t
  return Promise.race([p, new Promise((_, rej) => (t = setTimeout(() => rej({ code: 'timeout', message: 'sin respuesta' }), ms)))]).finally(() => clearTimeout(t))
}
const WRITE_TIMEOUT = 15000

function fillDefaults(p) {
  const d = defaultProfile()
  const out = deepMerge(d, plain(p) || {})
  return out
}

function lsGet(k) {
  try {
    const v = localStorage.getItem(k)
    return v ? JSON.parse(v) : null
  } catch (e) {
    return null
  }
}
function lsSet(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
    return true
  } catch (e) {
    return false
  }
}

class Store {
  constructor() {
    this.profile = defaultProfile()
    this.mode = 'memory'
    this.memGames = []
    this.pending = new Set()
    this.listeners = new Set()
    this.uid = null
    this.db = null
    this._saveTimer = null
    this._chain = Promise.resolve()
    this.ready = false
    this.lastSaveError = null
  }

  on(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  emit(what) {
    for (const fn of this.listeners) {
      try {
        fn(what)
      } catch (e) {
        console.error(e)
      }
    }
  }

  async init() {
    // 1) local data, immediately
    const local = lsGet(LS_PROFILE)
    if (local) {
      this.profile = fillDefaults(local)
      this.mode = 'local'
    } else if (lsSet('escaque:probe', 1)) {
      this.mode = 'local'
    }
    this.memGames = lsGet(LS_GAMES) || []
    this.pending = new Set(lsGet(LS_PENDING) || [])
    this.ready = true
    this.emit('profile')
    // 2) the account database, when available (may arrive later)
    this.connectDb()
    return this
  }

  async connectDb() {
    try {
      const [db, user] = await Promise.all([useCap('db'), useCap('user')])
      if (!db || !user) return
      const id = await user.id()
      if (!id) return
      this.db = db
      this.uid = id
      const ref = db.doc(`data/users/${id}/profile`)
      const snap = await withTimeout(ref.get(), WRITE_TIMEOUT)
      if (snap.exists) {
        const remote = fillDefaults(plain(snap.data()))
        // keep whichever profile is newer
        const localTs = this.profile.updatedAt || 0
        const remoteTs = remote.updatedAt || 0
        if (remoteTs >= localTs || !this.profile.onboarded) this.profile = remote
        else this.scheduleSave(0)
      } else {
        // first time on the account: migrate local data if any
        await withTimeout(ref.set(JSON.parse(JSON.stringify({ ...this.profile, updatedAt: Date.now() }))), WRITE_TIMEOUT)
        for (const g of this.memGames.slice(0, 60)) {
          try {
            await withTimeout(this.gamesCol().doc(g.id).set(JSON.parse(JSON.stringify(g))), WRITE_TIMEOUT)
          } catch (e) {
            break
          }
        }
      }
      this.mode = 'db'
      lsSet(LS_PROFILE, this.profile)
      this.emit('profile')
      this.emit('mode')
      this.syncLocalGames()
    } catch (e) {
      console.warn('[store] db unavailable', e && (e.code || e.message))
    }
  }

  gamesCol() {
    return this.db.doc(`data/users/${this.uid}/profile`).collection('games')
  }

  /** One database write at a time (shared queue) with a time limit, so a call that
   * never answers cannot block every later save. Resolves true/false. */
  dbWrite(fn, what) {
    const run = () =>
      withTimeout(Promise.resolve().then(fn), WRITE_TIMEOUT).then(
        () => true,
        (e) => {
          this.lastSaveError = { what, code: (e && (e.code || e.message)) || 'error', at: Date.now() }
          console.warn('[store] ' + what + ' failed', e && (e.code || e.message))
          return false
        },
      )
    const p = this._chain.then(run, run)
    this._chain = p
    return p
  }

  savePending() {
    lsSet(LS_PENDING, [...this.pending].slice(-200))
  }

  /** Upload games kept in this browser that the account does not have yet (e.g. a
   * write that failed). Runs in the background after connecting. */
  async syncLocalGames() {
    if (this.mode !== 'db' || !this.db || !this.memGames.length) return
    try {
      const snap = await withTimeout(this.gamesCol().orderBy('date', 'desc').limit(300).get(), WRITE_TIMEOUT)
      const have = new Set(snap.docs.map((d) => d.id))
      const missing = this.memGames.filter((g) => g && g.id && this.pending.has(g.id) && !have.has(g.id)).slice(0, 60)
      for (const id of [...this.pending]) if (have.has(id)) this.pending.delete(id)
      for (const g of missing) {
        const ok = await this.dbWrite(() => this.gamesCol().doc(g.id).set(plain(g)), 'sync game')
        if (!ok) break
        this.pending.delete(g.id)
      }
      this.savePending()
      if (missing.length) this.emit('games')
    } catch (e) {
      console.warn('[store] sync games', e && (e.code || e.message))
    }
  }

  get(path) {
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), this.profile)
  }

  /** Deep-merge a patch into the profile and save soon. */
  update(patch, { immediate = false } = {}) {
    deepMerge(this.profile, patch)
    this.profile.updatedAt = Date.now()
    this.emit('profile')
    this.scheduleSave(immediate ? 0 : 1200)
  }

  /** Mutate with a function then save. */
  mutate(fn, opts) {
    fn(this.profile)
    this.update({}, opts)
  }

  scheduleSave(ms) {
    clearTimeout(this._saveTimer)
    this._saveTimer = setTimeout(() => this.saveNow(), ms)
  }

  saveNow() {
    const snapshot = JSON.parse(JSON.stringify(this.profile))
    lsSet(LS_PROFILE, snapshot)
    if (this.mode === 'db' && this.db) return this.dbWrite(() => this.db.doc(`data/users/${this.uid}/profile`).set(snapshot), 'save profile')
    return Promise.resolve(true)
  }

  // ---- games -----------------------------------------------------------
  async listGames(limit = 100) {
    const local = this.memGames.filter((g) => g && g.id)
    if (this.mode === 'db' && this.db) {
      try {
        const snap = await withTimeout(this.gamesCol().orderBy('date', 'desc').limit(limit).get(), WRITE_TIMEOUT)
        const byId = new Map()
        for (const d of snap.docs) byId.set(d.id, { ...plain(d.data()), id: d.id })
        // games of this browser that have not reached the account yet still count
        for (const g of local) if (!byId.has(g.id) && this.pending.has(g.id)) byId.set(g.id, plain(g))
        return [...byId.values()].sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, limit)
      } catch (e) {
        console.warn('[store] list games', e && (e.code || e.message))
      }
    }
    return plain([...local].sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, limit))
  }

  async getGame(id) {
    if (this.mode === 'db' && this.db) {
      try {
        const s = await withTimeout(this.gamesCol().doc(id).get(), WRITE_TIMEOUT)
        if (s.exists) return { ...plain(s.data()), id }
      } catch (e) {}
    }
    return plain(this.memGames.find((g) => g.id === id) || null)
  }

  async saveGame(game) {
    const clean = JSON.parse(JSON.stringify(game))
    const i = this.memGames.findIndex((g) => g.id === game.id)
    if (i >= 0) this.memGames[i] = clean
    else this.memGames.unshift(clean)
    // keep local storage bounded
    if (this.memGames.length > 150) this.memGames.length = 150
    if (!lsSet(LS_GAMES, this.memGames)) {
      // too big: drop analyses of older games
      for (const g of this.memGames.slice(30)) delete g.analysis
      lsSet(LS_GAMES, this.memGames)
    }
    this.emit('games')
    if (this.mode === 'db' && this.db) {
      const body = plain(clean)
      this.pending.add(game.id)
      this.savePending()
      const ok = await this.dbWrite(() => this.gamesCol().doc(game.id).set(body), 'save game')
      if (ok) {
        this.pending.delete(game.id)
        this.savePending()
      }
      return ok
    }
    return true
  }

  async deleteGame(id) {
    this.memGames = this.memGames.filter((g) => g.id !== id)
    this.pending.delete(id)
    this.savePending()
    lsSet(LS_GAMES, this.memGames)
    if (this.mode === 'db' && this.db) {
      try {
        await this.gamesCol().doc(id).delete()
      } catch (e) {}
    }
    this.emit('games')
  }

  // ---- daily plan & streak ------------------------------------------------
  touchDaily() {
    const t = todayStr()
    const p = this.profile
    if (p.daily.date !== t) {
      p.daily = { date: t, puzzles: 0, game: false, review: false, lesson: false, practice: false }
    }
    return p.daily
  }

  /** Register study activity today (keeps the streak). */
  activity(kind, amount = 1) {
    const t = todayStr()
    const p = this.profile
    this.touchDaily()
    if (kind === 'puzzle') p.daily.puzzles += amount
    if (kind === 'game') p.daily.game = true
    if (kind === 'review') p.daily.review = true
    if (kind === 'lesson') p.daily.lesson = true
    if (kind === 'practice') p.daily.practice = true
    // activity log for the weekly summary (last 60 days)
    p.log = p.log || {}
    const L = p.log[t] || (p.log[t] = {})
    L[kind] = (L[kind] || 0) + amount
    const days = Object.keys(p.log).sort()
    for (const k of days.slice(0, Math.max(0, days.length - 60))) delete p.log[k]
    if (p.streak.last !== t) {
      const gap = p.streak.last ? daysBetween(p.streak.last, t) : 99
      p.streak.cur = gap === 1 ? p.streak.cur + 1 : 1
      p.streak.best = Math.max(p.streak.best, p.streak.cur)
      p.streak.last = t
    }
    this.update({})
  }

  exportAll(games) {
    return JSON.stringify({ app: 'escaque', exportedAt: new Date().toISOString(), profile: this.profile, games }, null, 1)
  }

  async importAll(json) {
    const d = JSON.parse(json)
    if (!d || d.app !== 'escaque') throw new Error('No es una copia de Escaque')
    this.profile = fillDefaults(d.profile)
    this.update({}, { immediate: true })
    for (const g of d.games || []) await this.saveGame(g)
  }
}

export const store = new Store()
