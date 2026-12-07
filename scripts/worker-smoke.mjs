// Starts the API worker in the real Workers runtime (wrangler dev, local D1) and checks it
// answers: GET /api/nope must return 404. Catches start-up errors that unit tests can't,
// such as a bad export in the entry module (QA3-1), a broken binding or compatibility flag.
import { spawn, spawnSync } from 'node:child_process';

const PORT = 8787 + Math.floor(Math.random() * 500);
const URL = `http://127.0.0.1:${PORT}/api/nope`;
const LIMIT_MS = 90_000;

const WIN = process.platform === 'win32';
const ARGS = ['wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', String(PORT)];
const OPTS = {
  cwd: new globalThis.URL('../worker/', import.meta.url),
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: !WIN,
};
// Windows needs a shell to find npx.cmd; one command string avoids Node's DEP0190 warning.
const child = WIN ? spawn(`npx ${ARGS.join(' ')}`, { ...OPTS, shell: true }) : spawn('npx', ARGS, OPTS);
let log = '';
child.stdout.on('data', (d) => (log += d));
child.stderr.on('data', (d) => (log += d));

function stop(code) {
  try {
    // Synchronous, so the whole tree (shell, wrangler, workerd) is gone before we exit.
    if (WIN) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-child.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
  process.exit(code);
}

const start = Date.now();
child.on('exit', (c) => {
  console.error(`wrangler dev exited early (code ${c}):\n${log}`);
  process.exit(1);
});
for (;;) {
  try {
    const r = await fetch(URL);
    if (r.status === 404) {
      console.log(`worker smoke: GET /api/nope -> 404 after ${Math.round((Date.now() - start) / 1000)} s`);
      child.removeAllListeners('exit');
      stop(0);
    }
    console.error(`worker smoke: expected 404, got ${r.status}`);
    child.removeAllListeners('exit');
    stop(1);
  } catch {
    /* not up yet */
  }
  if (Date.now() - start > LIMIT_MS) {
    console.error(`worker smoke: no answer in ${LIMIT_MS / 1000} s:\n${log}`);
    child.removeAllListeners('exit');
    stop(1);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
