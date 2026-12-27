import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export interface ServerConfig {
  host: string;
  port: number;
  dataDir: string;
  staticDir: string;
  root: string;
  trustProxy: boolean;
  secretKey: string | undefined;
}

function parsePort(value: string | undefined, fallback: number): number {
  const port = Number(value ?? fallback);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error(`Invalid PORT: ${String(value)}`);
  return port;
}

// The same code runs from server/ in development and from build/server/server/
// in production, so the project root is found rather than assumed.
function projectRoot(start: string): string {
  for (let directory = start; ; directory = dirname(directory)) {
    if (existsSync(join(directory, 'package.json'))) return directory;
    if (dirname(directory) === directory) return process.cwd();
  }
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const root = projectRoot(import.meta.dirname);
  return {
    // Loopback only: `tailscale serve` or another local proxy can share it, and
    // nobody else on the network can reach the first-run setup page. Set HOST to widen.
    host: env.HOST ?? '127.0.0.1',
    port: parsePort(env.PORT, 5173),
    dataDir: resolve(env.INTENTORA_DATA_DIR ?? resolve(root, 'data')),
    staticDir: resolve(root, 'dist'),
    root,
    trustProxy: env.INTENTORA_TRUST_PROXY === '1',
    secretKey: env.INTENTORA_SECRET_KEY || undefined,
  };
}
