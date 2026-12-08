// Starts all 8 task servers at once, each with a coloured [tN] prefix.
// Ctrl+C stops them all. Usage: npm start  (from this folder)

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const colours = [31, 32, 33, 34, 35, 36, 91, 92];
const children = [];

for (let n = 1; n <= 8; n++) {
  const dir = path.join(__dirname, `task-${n}`);
  const tag = `\x1b[${colours[n - 1]}m[t${n}]\x1b[0m`;

  if (!fs.existsSync(path.join(dir, 'node_modules'))) {
    console.log(`${tag} skipped: run "npm run install:all" first`);
    continue;
  }

  const child = spawn(process.execPath, ['server.js'], { cwd: dir, env: process.env });
  const print = (stream) => (chunk) =>
    chunk.toString().split('\n').filter(Boolean).forEach((line) => stream.write(`${tag} ${line}\n`));
  child.stdout.on('data', print(process.stdout));
  child.stderr.on('data', print(process.stderr));
  child.on('exit', (code) => code && console.log(`${tag} exited with code ${code}`));
  children.push(child);
}

const stop = () => {
  children.forEach((c) => c.kill('SIGINT'));
  setTimeout(() => process.exit(0), 1500);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
