// Bundle the project's source files into one text file (dist/src-backup/escaque-src.txt)
// that is published next to the app as a recovery copy. Restore with
// scripts/restore-backup.mjs (each file is introduced by a "===== FILE: path =====" line).
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')
const INCLUDE = ['src', 'scripts', 'tests', 'PROGRESO.md', 'vendor/chessjs/pgn.ts', 'vendor/chess.mjs']
const SKIP = /\.(png|wasm|json)$/

function walk(p, out) {
  const st = statSync(p)
  if (st.isDirectory()) for (const f of readdirSync(p).sort()) walk(join(p, f), out)
  else if (!SKIP.test(p)) out.push(p)
}

const files = []
for (const inc of INCLUDE) walk(join(ROOT, inc), files)
let text = `ESCAQUE SOURCE BACKUP ${new Date().toISOString()}\n`
for (const f of files) {
  text += `\n===== FILE: ${relative(ROOT, f)} =====\n` + readFileSync(f, 'utf8')
}
mkdirSync(ROOT + '/dist/src-backup', { recursive: true })
writeFileSync(ROOT + '/dist/src-backup/escaque-src.txt', text)
console.log('backup', files.length, 'files', (text.length / 1024).toFixed(0) + ' KB')
