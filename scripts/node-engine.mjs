// Node transport for the UCI wrapper: runs the Stockfish build as a
// child process (the stockfish.js builds act as a UCI CLI under Node).
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { UciEngine } from '../src/core/uci.js'

const ENGINE = fileURLToPath(new URL('../engine/stockfish-17.1-lite-single-03e3232.js', import.meta.url))

export async function nodeEngine({ hash = 32, path = ENGINE } = {}) {
  const proc = spawn(process.execPath.includes('bun') ? 'node' : process.execPath, [path], { stdio: ['pipe', 'pipe', 'inherit'] })
  let buf = ''
  const t = {
    onLine: null,
    send: (cmd) => proc.stdin.write(cmd + '\n'),
  }
  proc.stdout.on('data', (d) => {
    buf += d.toString()
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i)
      buf = buf.slice(i + 1)
      t.onLine && t.onLine(line)
    }
  })
  const eng = new UciEngine(t, { name: 'node' })
  await eng.init(60000)
  eng.setOption('Hash', hash)
  await eng.isReady()
  eng.quit = () => {
    try {
      proc.stdin.write('quit\n')
    } catch (e) {}
    setTimeout(() => proc.kill(), 200)
  }
  return eng
}
