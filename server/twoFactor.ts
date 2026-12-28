import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { transaction, type Database } from './db.js';
import { HttpError } from './http.js';
import type { Vault } from './vault.js';

// RFC 6238 with the defaults every authenticator app supports: SHA-1, 6 digits, 30 seconds.
const STEP_SECONDS = 30;
const DIGITS = 6;
const DRIFT_STEPS = 1;
const SECRET_BYTES = 20;
const RECOVERY_CODES = 8;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

interface TwoFactorRow {
  totp_secret: string | null;
  totp_enabled: number;
  totp_last_step: number;
}

function toBase32(bytes: Buffer): string {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((group) => BASE32.charAt(Number.parseInt(group.padEnd(5, '0'), 2))).join('');
}

function fromBase32(text: string): Buffer {
  const bits = Array.from(text, (letter) => BASE32.indexOf(letter).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((group) => Number.parseInt(group, 2)));
}

export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = (digest.at(-1) ?? 0) & 0xf;
  const value = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 10 ** DIGITS).padStart(DIGITS, '0');
}

export const stepAt = (now: number) => Math.floor(now / 1000 / STEP_SECONDS);

// Returns the step the code belongs to, or null. A step at or before `lastStep` was already used.
function matchingStep(secret: string, code: string, lastStep: number, now: number): number | null {
  const current = stepAt(now);
  for (let step = current - DRIFT_STEPS; step <= current + DRIFT_STEPS; step += 1) {
    if (step > lastStep && timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}

const recoveryHash = (code: string) => createHash('sha256').update(code).digest('hex');

export class TwoFactor {
  constructor(
    private readonly db: Database,
    private readonly vault: Vault,
    private readonly now: () => number = Date.now,
  ) {}

  private row(userId: string): TwoFactorRow {
    return this.db.prepare('SELECT totp_secret, totp_enabled, totp_last_step FROM users WHERE id = ?').get(userId) as unknown as TwoFactorRow;
  }

  isEnabled(userId: string): boolean {
    return this.row(userId).totp_enabled === 1;
  }

  recoveryCodesLeft(userId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS count FROM recovery_codes WHERE user_id = ?').get(userId) as { count: number }).count;
  }

  start(userId: string, username: string): { secret: string; uri: string } {
    if (this.isEnabled(userId)) throw new HttpError(409, 'twoFactorOn');
    const secret = toBase32(randomBytes(SECRET_BYTES));
    this.db.prepare('UPDATE users SET totp_secret = ?, totp_last_step = 0 WHERE id = ?').run(this.vault.seal(secret), userId);
    return { secret, uri: `otpauth://totp/Intentora:${encodeURIComponent(username)}?secret=${secret}&issuer=Intentora` };
  }

  // The first code proves the app was set up correctly before the account depends on it.
  enable(userId: string, code: string): string[] {
    const row = this.row(userId);
    if (row.totp_enabled) throw new HttpError(409, 'twoFactorOn');
    const digits = code.replaceAll(/\s/g, '');
    const step = row.totp_secret && /^\d{6}$/.test(digits) ? matchingStep(this.vault.open(row.totp_secret), digits, row.totp_last_step, this.now()) : null;
    if (step === null) throw new HttpError(401, 'invalidCode');
    const codes = Array.from({ length: RECOVERY_CODES }, () => randomBytes(8).toString('hex'));
    transaction(this.db, () => {
      this.db.prepare('UPDATE users SET totp_enabled = 1, totp_last_step = ? WHERE id = ?').run(step, userId);
      this.db.prepare('DELETE FROM recovery_codes WHERE user_id = ?').run(userId);
      const insert = this.db.prepare('INSERT INTO recovery_codes (user_id, code_hash) VALUES (?, ?)');
      for (const recovery of codes) insert.run(userId, recoveryHash(recovery));
    });
    return codes.map((recovery) => recovery.match(/.{4}/g)?.join('-') ?? recovery);
  }

  // Accepts a current app code or an unused recovery code, and spends it.
  verify(userId: string, code: string): boolean {
    const plain = code.replaceAll(/[\s-]/g, '').toLowerCase();
    if (/^\d{6}$/.test(plain)) {
      const row = this.row(userId);
      const step = row.totp_secret ? matchingStep(this.vault.open(row.totp_secret), plain, row.totp_last_step, this.now()) : null;
      if (step === null) return false;
      this.db.prepare('UPDATE users SET totp_last_step = ? WHERE id = ?').run(step, userId);
      return true;
    }
    return this.db.prepare('DELETE FROM recovery_codes WHERE user_id = ? AND code_hash = ?').run(userId, recoveryHash(plain)).changes > 0;
  }
}

export function clearTwoFactor(db: Database, userId: string): void {
  db.prepare('UPDATE users SET totp_secret = NULL, totp_enabled = 0, totp_last_step = 0 WHERE id = ?').run(userId);
  db.prepare('DELETE FROM recovery_codes WHERE user_id = ?').run(userId);
}
