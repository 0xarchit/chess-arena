import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

const manifest = new URL(import.meta.resolve('stockfish/package.json'))
const { buildVersion, version } = JSON.parse(await readFile(manifest, 'utf8'))
const assets = new URL('../public/stockfish/', import.meta.url)
const versionedAssets = new URL(`${version}/`, assets)
const engine = `bin/stockfish-${buildVersion}-lite-single`

await mkdir(versionedAssets, { recursive: true })
await Promise.all([
  rm(new URL('stockfish.js', assets), { force: true }),
  rm(new URL('stockfish.wasm', assets), { force: true }),
  copyFile(new URL(`${engine}.js`, manifest), new URL('stockfish.js', versionedAssets)),
  copyFile(new URL(`${engine}.wasm`, manifest), new URL('stockfish.wasm', versionedAssets)),
  copyFile(new URL('Copying.txt', manifest), new URL('Copying.txt', assets)),
  writeFile(
    new URL('SOURCE.txt', assets),
    `Stockfish.js ${version} is licensed under GPLv3. See Copying.txt.
Source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v${version}
`,
  ),
])
