// Generate src/styles/pieces.css with data-URI piece sets from lila (licenses in credits).
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
const SETS = ['cburnett', 'merida', 'california', 'staunty']
const P = ['K', 'Q', 'R', 'B', 'N', 'P']
let css = '/* Piece sets: cburnett & merida (GPLv2+), california & staunty (CC BY-NC-SA 4.0) via lichess */\n'
for (const s of SETS) {
  for (const c of ['w', 'b']) {
    for (const p of P) {
      const svg = readFileSync(`/home/claude/ext/lila/public/piece/${s}/${c}${p}.svg`)
      const b64 = Buffer.from(svg).toString('base64')
      css += `.ps-${s} .${c}${p}{background-image:url("data:image/svg+xml;base64,${b64}")}\n`
    }
  }
}
writeFileSync(fileURLToPath(new URL('../src/styles/pieces.css', import.meta.url)), css)
console.log('pieces.css', css.length)
