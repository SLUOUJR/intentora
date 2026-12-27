import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, type AppOptions } from './app.js';
import { openDatabase, type Database } from './db.js';
import { Vault } from './vault.js';

export const PASSWORD = 'correct horse battery';

interface CallOptions {
  method?: string;
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
}

export interface TestServer {
  db: Database;
  call: (path: string, options?: CallOptions) => Promise<Response>;
  // Creates an account and returns its session cookie. The first one is the owner.
  join: (username: string) => Promise<string>;
  close: () => void;
}

export const cookieOf = (response: Response) => (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';

export async function startTestServer(options: Partial<AppOptions> = {}): Promise<TestServer> {
  const db = openDatabase(null);
  const handle = createApp({ db, staticDir: null, vault: new Vault(randomBytes(32)), log: () => undefined, ...options });
  const server = createServer((request, response) => void handle(request, response));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const call: TestServer['call'] = (path, { method = 'GET', body, cookie, headers = {} } = {}) =>
    fetch(base + path, {
      method,
      headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), 'x-intentora': '1', ...(cookie ? { cookie } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  const join = async (username: string) => {
    const first = !db.prepare('SELECT 1 FROM users').get();
    if (!first) db.prepare("INSERT OR REPLACE INTO instance_settings (key, value) VALUES ('signup', 'open')").run();
    const response = await call(first ? '/api/auth/setup' : '/api/auth/signup', { method: 'POST', body: { username, password: PASSWORD } });
    if (response.status !== 201) throw new Error(`Could not create ${username}: ${response.status}`);
    return cookieOf(response);
  };

  return {
    db,
    call,
    join,
    close: () => {
      server.close();
      db.close();
    },
  };
}
