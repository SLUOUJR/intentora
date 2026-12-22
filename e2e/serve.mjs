import { execSync, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = process.argv[2] ?? '4173';
execSync('npm run build', { stdio: 'inherit' });
const dataDir = mkdtempSync(join(tmpdir(), 'intentora-e2e-'));
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'build/server/server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: port, HOST: '127.0.0.1', INTENTORA_DATA_DIR: dataDir },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 0));
