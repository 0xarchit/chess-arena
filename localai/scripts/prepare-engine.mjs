import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const packageJson = new URL(import.meta.resolve("stockfish/package.json"));
const { buildVersion, version } = JSON.parse(await readFile(packageJson, "utf8"));
const assets = new URL("../public/stockfish/", import.meta.url);
const engineName = `stockfish-${buildVersion}-lite-single`;

await mkdir(assets, { recursive: true });
await Promise.all([
  copyFile(new URL(`bin/${engineName}.js`, packageJson), new URL("stockfish.js", assets)),
  copyFile(new URL(`bin/${engineName}.wasm`, packageJson), new URL("stockfish.wasm", assets)),
  copyFile(new URL("Copying.txt", packageJson), new URL("Copying.txt", assets)),
  writeFile(
    new URL("SOURCE.txt", assets),
    `Stockfish.js ${version} is licensed under the GNU General Public License v3. See Copying.txt.
The corresponding source and build instructions are at https://github.com/nmrugg/stockfish.js/tree/v${version}
`,
  ),
]);
