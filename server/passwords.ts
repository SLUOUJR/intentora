import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { HttpError } from './http.js';

// scrypt parameters from the OWASP Password Storage Cheat Sheet (N=2^17, r=8, p=1).
const PARAMS = { N: 2 ** 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const MAX_MEMORY = 256 * 1024 * 1024;

// Each hash takes 128 MB, so a burst of sign-ins could exhaust the server's memory without a cap.
const MAX_RUNNING = 3;
const MAX_WAITING = 30;
let running = 0;
const waiting: (() => void)[] = [];

async function derive(password: string, salt: Buffer, params: { N: number; r: number; p: number }): Promise<Buffer> {
  if (running >= MAX_RUNNING) {
    if (waiting.length >= MAX_WAITING) throw new HttpError(503, 'busy', { 'retry-after': '5' });
    await new Promise<void>((resolve) => waiting.push(resolve));
  } else {
    running += 1;
  }
  const options: ScryptOptions = { ...params, maxmem: MAX_MEMORY };
  try {
    return await new Promise((resolve, reject) => {
      scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, options, (error, key) => {
        if (error) reject(error);
        else resolve(key);
      });
    });
  } finally {
    // A waiting hash takes over this slot, so the count only drops when nobody waits.
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

const COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'iloveyou', 'admin', 'intentora', '123456', 'abc123', '111111'];

// Catches the guesses an attacker tries first; length does the rest.
export function isGuessable(password: string, username: string): boolean {
  const plain = password.toLowerCase();
  if (new Set(plain).size < 5) return true;
  const rest = [username.toLowerCase(), ...COMMON].reduce((text, word) => text.replaceAll(word, ''), plain);
  return rest.length < 6;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), { N: Number(n), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Verifying against this keeps the response time the same for unknown usernames.
let decoy: Promise<string> | null = null;
export function decoyHash(): Promise<string> {
  decoy ??= hashPassword(randomBytes(16).toString('hex'));
  return decoy;
}
