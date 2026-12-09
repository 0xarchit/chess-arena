const { spawnSync } = require('child_process');
const args = process.argv.slice(2);
const result = spawnSync(
  process.execPath,
  ['C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js', ...args],
  { cwd: 'C:\\Ps2\\chess-arena\\frontend', stdio: 'inherit', shell: false }
);
process.exit(result.status ?? 1);
