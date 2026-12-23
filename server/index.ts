import { createServer } from 'node:http';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { openDatabase } from './db.js';

const config = readConfig();
const db = openDatabase(config.dataDir);
const handle = createApp({ db, staticDir: config.staticDir });

const server = createServer((request, response) => void handle(request, response));
server.requestTimeout = 120_000;
server.headersTimeout = 30_000;

server.listen(config.port, config.host, () => {
  console.log(`Intentora is running at http://localhost:${config.port}`);
  console.log(`Data is stored in ${config.dataDir}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
