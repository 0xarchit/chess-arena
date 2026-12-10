import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'

const enginePath = fileURLToPath(new URL('../localai/src/engine.js', import.meta.url))
const { version: stockfishVersion } = createRequire(import.meta.url)('stockfish/package.json')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backend = env.VITE_DEV_BACKEND_URL || 'http://127.0.0.1:5000'
  return {
    plugins: [react()],
    define: { __STOCKFISH_VERSION__: JSON.stringify(stockfishVersion) },
    resolve: {
      alias: { 'online-chess-arena-localai': enginePath },
      dedupe: ['chess.js'],
    },
    server: {
      fs: { allow: [searchForWorkspaceRoot(process.cwd()), enginePath] },
      proxy: {
        '/api': backend,
        '/socket.io': { target: backend, ws: true },
      },
    },
  }
})
