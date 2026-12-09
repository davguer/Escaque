// Artifact runtime capabilities (window.claude.use). Every capability may be
// absent (null): the app works without them and lights features up later.

const cache = {}

/** True when the page runs inside claude.ai (artifact runtime), false on a normal website. */
export const inClaude = typeof window !== 'undefined' && !!window.claude && typeof window.claude.use === 'function'

// On a normal website, downloads go through a plain <a download> link.
const webDownloads = {
  async save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data)], { type: /\.json$/.test(filename) ? 'application/json' : 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  },
}

export function useCap(name) {
  if (cache[name]) return cache[name]
  const c = typeof window !== 'undefined' ? window.claude : null
  if (!c || typeof c.use !== 'function') {
    cache[name] = Promise.resolve(name === 'downloads' && typeof document !== 'undefined' ? webDownloads : null)
    return cache[name]
  }
  cache[name] = Promise.resolve()
    .then(() => c.use(name))
    .then((x) => x || null)
    .catch(() => null)
  return cache[name]
}

export const caps = {
  sample: null,
  db: null,
  user: null,
  downloads: null,
  ready: false,
}

export async function initCaps(onChange) {
  const names = ['sample', 'db', 'user', 'downloads']
  await Promise.all(
    names.map((n) =>
      useCap(n).then((v) => {
        caps[n] = v
        onChange && onChange(n, v)
      }),
    ),
  )
  caps.ready = true
  return caps
}

/**
 * Offer a file to the viewer (they confirm it). Resolves 'saved', 'declined',
 * 'busy' (another prompt is open) or 'unavailable'.
 */
export async function saveFile(filename, data) {
  const d = caps.downloads || (await useCap('downloads'))
  if (!d) return 'unavailable'
  try {
    await d.save({ filename, data })
    return 'saved'
  } catch (e) {
    const code = e && e.code
    if (code === 'declined') return 'declined'
    if (code === 'rate_limited') return 'busy'
    return 'unavailable'
  }
}

/** Toast for a saveFile() outcome; a declined save stays silent. */
export function saveNotice(result, toast, fallback) {
  if (result === 'saved') toast('Archivo guardado.')
  else if (result === 'busy') toast('Ya hay una descarga pendiente de confirmar.')
  else if (result === 'unavailable') toast(fallback)
}
