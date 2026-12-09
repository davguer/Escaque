// Browser engine loader: Stockfish 17.1 lite (WebAssembly) with a pure
// JavaScript fallback for environments that refuse WebAssembly.
import { UciEngine } from './uci.js'

export const ENGINE_FILES = {
  wasm: 'engine/stockfish-17.1-lite-single-03e3232.js',
  asm: 'engine/stockfish-17.1-asm-341ff22.js',
  cdnAsm: 'https://cdn.jsdelivr.net/npm/stockfish@17.1.0/src/stockfish-17.1-asm-341ff22.js',
}

function workerTransport(worker) {
  const t = {
    onLine: null,
    send: (cmd) => worker.postMessage(cmd),
    terminate: () => worker.terminate(),
  }
  worker.onmessage = (e) => {
    const d = e.data
    if (typeof d === 'string') {
      // a worker may batch several lines in one message
      if (d.includes('\n')) d.split('\n').forEach((l) => t.onLine && t.onLine(l))
      else t.onLine && t.onLine(d)
    }
  }
  return t
}

function wasmSupported() {
  try {
    if (typeof WebAssembly !== 'object' || typeof WebAssembly.validate !== 'function') return false
    // smallest valid module
    return WebAssembly.validate(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00))
  } catch (e) {
    return false
  }
}

async function tryStart(makeWorker, label, timeout) {
  let worker
  try {
    worker = makeWorker()
  } catch (e) {
    throw new Error(label + ': ' + (e && e.message))
  }
  const transport = workerTransport(worker)
  const eng = new UciEngine(transport, { name: label })
  const failed = new Promise((_, reject) => {
    worker.onerror = (ev) => {
      try {
        ev.preventDefault()
      } catch (e) {}
      reject(new Error(label + ' error: ' + (ev && ev.message)))
    }
  })
  try {
    await Promise.race([eng.init(timeout), failed])
    worker.onerror = (ev) => {
      console.warn('engine worker error', ev && ev.message)
      eng.crashed = true
    }
    eng.flavor = label
    eng.terminate = () => worker.terminate()
    return eng
  } catch (e) {
    try {
      worker.terminate()
    } catch (x) {}
    throw e
  }
}

const blobWorker = (url, hash = '') => {
  const src = `importScripts(${JSON.stringify(url)});`
  const blob = new Blob([src], { type: 'application/javascript' })
  return new Worker(URL.createObjectURL(blob) + (hash ? '#' + hash : ''))
}

/**
 * Start an engine, trying the fastest flavor first.
 * Resolves to a UciEngine with `.flavor` = 'wasm' | 'js' | 'js-cdn'.
 */
export async function startEngine({ hash = 32, preferJs = false, onStatus } = {}) {
  const attempts = []
  const base = new URL('.', location.href).href
  const abs = (p) => new URL(p, base).href
  if (wasmSupported() && !preferJs) {
    attempts.push(['wasm', () => new Worker(abs(ENGINE_FILES.wasm)), 45000])
    // Some frames refuse a same-origin worker URL but allow blob: workers.
    attempts.push([
      'wasm',
      () => blobWorker(abs(ENGINE_FILES.wasm), encodeURIComponent(abs(ENGINE_FILES.wasm.replace(/\.js$/, '.wasm')))),
      45000,
    ])
  }
  attempts.push(['js', () => new Worker(abs(ENGINE_FILES.asm)), 90000])
  attempts.push(['js', () => blobWorker(abs(ENGINE_FILES.asm)), 90000])
  attempts.push(['js-cdn', () => blobWorker(ENGINE_FILES.cdnAsm), 90000])
  let lastErr
  for (const [label, make, timeout] of attempts) {
    try {
      onStatus && onStatus('loading', label)
      const eng = await tryStart(make, label, timeout)
      eng.setOption('Hash', hash)
      eng.setOption('UCI_ShowWDL', 'false')
      await eng.isReady()
      onStatus && onStatus('ready', label)
      return eng
    } catch (e) {
      lastErr = e
      console.warn('[engine] attempt failed', label, e && e.message)
    }
  }
  onStatus && onStatus('failed', String(lastErr && lastErr.message))
  throw lastErr || new Error('No engine available')
}

/**
 * Two engines: one for the bots (limited strength) and one for analysis.
 * They load lazily and share the same flavor.
 */
class EnginePool {
  constructor() {
    this._play = null
    this._analysis = null
    this.status = 'idle'
    this.flavor = null
    this.listeners = new Set()
  }
  onChange(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  _emit() {
    for (const fn of this.listeners) fn(this.status, this.flavor)
  }
  _start(hash) {
    return startEngine({
      hash,
      preferJs: this.flavor === 'js',
      onStatus: (s, f) => {
        if (s === 'loading' && this.status !== 'ready') this.status = 'loading'
        if (s === 'ready') {
          this.status = 'ready'
          this.flavor = f
        }
        if (s === 'failed' && this.status !== 'ready') this.status = 'failed'
        this._emit()
      },
    })
  }
  play() {
    if (!this._play) this._play = this._start(16)
    return this._play
  }
  analysis() {
    if (!this._analysis) {
      // start the second engine after the first one decided the flavor
      this._analysis = (this._play || Promise.resolve()).catch(() => {}).then(() => this._start(32))
    }
    return this._analysis
  }
  /** Warm up the play engine early so the first move is quick. */
  warm() {
    this.play().catch(() => {})
  }
}

export const engines = new EnginePool()
