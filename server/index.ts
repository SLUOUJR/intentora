import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { openDatabase } from './db.js';
import { checkRelease } from './release.js';
import { openVault } from './vault.js';

const config = readConfig();
const db = openDatabase(config.dataDir);
const release = checkRelease(config.root);
const setupCode = randomBytes(9).toString('base64url');
const handle = createApp({
  db,
  staticDir: config.staticDir,
  vault: openVault(config.dataDir, config.secretKey),
  setupCode,
  trustProxy: config.trustProxy,
  release: () => release,
});

const server = createServer((request, response) => void handle(request, response));
server.requestTimeout = 120_000;
server.headersTimeout = 30_000;

server.listen(config.port, config.host, () => {
  console.log(`Intentora is running at http://localhost:${config.port}`);
  console.log(`Data is stored in ${config.dataDir}`);
  if (!db.prepare('SELECT 1 FROM users').get()) console.log(`Setup code for creating the owner account from another device: ${setupCode}`);
});

release
  .then((status) => {
    if (status.status === 'changed') console.warn(`These files differ from release ${status.version}: ${status.files.join(', ')}`);
  })
  .catch((error: unknown) => console.warn('release.json could not be read', error));

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
