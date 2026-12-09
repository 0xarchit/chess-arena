const { spawnSync } = require('child_process');

const npmCli = 'C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js';
const cwd = 'C:/Ps2/chess-arena/frontend';

console.log('Installing dependencies in', cwd);

const install = spawnSync(process.execPath, [npmCli, 'install'], {
  cwd,
  stdio: 'inherit',
  shell: false,
});

if (install.error) {
  console.error('Install error:', install.error);
  process.exit(1);
}

console.log('Install exit code:', install.status);
if (install.status !== 0) process.exit(install.status);

console.log('\nStarting dev server...');
const dev = spawnSync(process.execPath, [npmCli, 'run', 'dev'], {
  cwd,
  stdio: 'inherit',
  shell: false,
});
process.exit(dev.status ?? 0);
