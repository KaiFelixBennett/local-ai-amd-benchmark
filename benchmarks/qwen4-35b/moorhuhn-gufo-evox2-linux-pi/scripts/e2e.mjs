/**
 * E2E orchestrator: builds (if needed), boots a local preview server, runs the
 * smoke test and all probes against it, then shuts the server down.
 *
 * Usage: npm run test:e2e            (uses system chromium at /usr/bin/chromium)
 *        CHROME=/path/to/chrome npm run test:e2e
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { existsSync } from 'node:fs';

const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/usr/bin/chromium';

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(' ')} exited ${code}`)),
    );
  });
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await sleep(250);
  }
  throw new Error(`preview server did not come up at ${url}`);
}

if (!existsSync(CHROME)) {
  console.error(`Chromium not found at ${CHROME}. Set CHROME=/path/to/chrome or install chromium.`);
  process.exit(1);
}

if (!existsSync('dist/index.html')) {
  console.log('No dist/ found — building first…');
  await run('npm', ['run', 'build']);
}

const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
  detached: true,
});

let failed = false;
try {
  await waitForServer(BASE);
  console.log(`Preview server up at ${BASE}\n`);
  for (const script of ['smoke.mjs', 'probe.mjs', 'probe2.mjs', 'probe3.mjs']) {
    console.log(`\n=== ${script} ===`);
    try {
      await run('node', [`scripts/${script}`, BASE]);
    } catch {
      failed = true;
      console.error(`${script} FAILED`);
      break;
    }
  }
} finally {
  try {
    process.kill(-preview.pid);
  } catch {
    preview.kill();
  }
}

process.exit(failed ? 1 : 0);
