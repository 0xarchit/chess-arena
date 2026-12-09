import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";

const localRoot = new URL("../", import.meta.url);
const chessEntry = new URL("dist/esm/chess.js", import.meta.resolve("chess.js/package.json"));
const routes = new Map([
  ["/", new URL("demo/index.html", localRoot)],
  ["/demo.css", new URL("demo/demo.css", localRoot)],
  ["/demo.js", new URL("demo/demo.js", localRoot)],
  ["/src/engine.js", new URL("src/engine.js", localRoot)],
  ["/chess.js", chessEntry],
  ["/chess.js.map", new URL("chess.js.map", chessEntry)],
]);

for (const filename of ["stockfish.js", "stockfish.wasm", "Copying.txt", "SOURCE.txt"]) {
  routes.set(`/stockfish/${filename}`, new URL(`public/stockfish/${filename}`, localRoot));
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
};

const host = "127.0.0.1";
const port = 4175;

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  const file = routes.get(request.url.split("?", 1)[0]);
  if (!file) {
    response.writeHead(404).end();
    return;
  }

  try {
    const contents = await readFile(file);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(file.pathname)],
      "Content-Length": contents.length,
    }).end(request.method === "HEAD" ? undefined : contents);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end("Could not read the demo file.");
  }
}).listen(port, host, () => {
  console.log(`Stockfish WASM demo running at http://${host}:${port}/`);
});
