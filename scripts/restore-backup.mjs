// Restore the source tree from a backup made by make-backup.mjs:
//   node restore-backup.mjs <escaque-src.txt> <target-dir>
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [src, target = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')] = process.argv.slice(2)
const text = readFileSync(src, 'utf8')
const parts = text.split(/\n===== FILE: (.+?) =====\n/)
let n = 0
for (let i = 1; i < parts.length; i += 2) {
  const p = join(target, parts[i])
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, parts[i + 1])
  n++
}
console.log('restored', n, 'files into', target)
