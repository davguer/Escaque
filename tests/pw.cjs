// Playwright, wherever it is installed: PLAYWRIGHT env var, the project, or the global npm folder.
const path = require('path')
const { execSync } = require('child_process')
const tries = [process.env.PLAYWRIGHT, 'playwright']
try {
  tries.push(path.join(execSync('npm root -g').toString().trim(), 'playwright'))
} catch (e) {}
for (const t of tries.filter(Boolean)) {
  try {
    module.exports = require(t)
    return
  } catch (e) {}
}
throw new Error('No encuentro Playwright: instálalo con "npm i -D playwright" o define PLAYWRIGHT con su ruta')
