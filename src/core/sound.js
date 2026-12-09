// Synthesized board sounds (no audio files): wooden taps and soft chimes.
let ctx = null
let enabled = true

export function setSound(on) {
  enabled = !!on
}

function ac() {
  if (!ctx) {
    try {
      const C = window.AudioContext || window.webkitAudioContext
      ctx = C ? new C() : null
    } catch (e) {
      ctx = null
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function tap(t0, { freq = 1700, q = 6, gain = 0.5, dur = 0.06, low = 180 } = {}) {
  const c = ac()
  if (!c) return
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  const src = c.createBufferSource()
  src.buffer = buf
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = freq
  bp.Q.value = q
  const g = c.createGain()
  g.gain.value = gain
  src.connect(bp).connect(g).connect(c.destination)
  src.start(t0)
  // body of the wood
  const o = c.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(low, t0)
  o.frequency.exponentialRampToValueAtTime(low * 0.6, t0 + 0.08)
  const og = c.createGain()
  og.gain.setValueAtTime(gain * 0.5, t0)
  og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1)
  o.connect(og).connect(c.destination)
  o.start(t0)
  o.stop(t0 + 0.12)
}

function tone(t0, freq, dur = 0.18, gain = 0.12, type = 'sine') {
  const c = ac()
  if (!c) return
  const o = c.createOscillator()
  o.type = type
  o.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(c.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

export function play(kind) {
  if (!enabled) return
  const c = ac()
  if (!c) return
  const t = c.currentTime + 0.005
  switch (kind) {
    case 'move':
      tap(t, { freq: 1500, gain: 0.45 })
      break
    case 'capture':
      tap(t, { freq: 1100, gain: 0.6, low: 140 })
      tap(t + 0.045, { freq: 1900, gain: 0.35 })
      break
    case 'castle':
      tap(t, { freq: 1500, gain: 0.45 })
      tap(t + 0.09, { freq: 1500, gain: 0.4 })
      break
    case 'check':
      tap(t, { freq: 1500, gain: 0.45 })
      tone(t + 0.02, 880, 0.16, 0.07, 'triangle')
      break
    case 'promote':
      tap(t, { freq: 1500, gain: 0.45 })
      tone(t + 0.04, 660, 0.12, 0.08)
      tone(t + 0.12, 990, 0.18, 0.08)
      break
    case 'start':
      tone(t, 523, 0.14, 0.08)
      tone(t + 0.1, 784, 0.22, 0.08)
      break
    case 'end':
      tone(t, 784, 0.18, 0.08)
      tone(t + 0.14, 659, 0.18, 0.08)
      tone(t + 0.28, 523, 0.32, 0.08)
      break
    case 'correct':
      tone(t, 659, 0.12, 0.09)
      tone(t + 0.09, 988, 0.22, 0.09)
      break
    case 'wrong':
      tone(t, 220, 0.22, 0.09, 'square')
      break
    case 'notify':
      tone(t, 880, 0.12, 0.06)
      break
    case 'lowtime':
      tone(t, 1046, 0.08, 0.06, 'square')
      break
    default:
      break
  }
}

/** Pick the right sound for a chess.js move object. */
export function moveSound(m, inCheck) {
  if (!m) return
  if (inCheck) return play('check')
  if (m.promotion) return play('promote')
  if (m.flags && (m.flags.includes('k') || m.flags.includes('q'))) return play('castle')
  if (m.captured) return play('capture')
  play('move')
}
