// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from './db';
import { isGuessable } from './passwords';
import { PreviewStore } from './previews';
import { checkRelease } from './release';
import { cookieOf, PASSWORD, startTestServer, type TestServer } from './testServer';
import { codeAt, stepAt, TwoFactor } from './twoFactor';
import { Vault } from './vault';

const errorOf = async (response: Response) => ((await response.json()) as { error: string }).error;

describe('claiming an installation', () => {
  let app: TestServer;
  const account = { username: 'owner', password: PASSWORD };
  beforeEach(async () => (app = await startTestServer({ setupCode: 'the-setup-code' })));
  afterEach(() => app.close());

  it('asks for the setup code when the visitor came through a proxy', async () => {
    const headers = { 'x-forwarded-for': '100.64.0.7' };
    expect(await (await app.call('/api/auth/state', { headers })).json()).toMatchObject({ setupCodeRequired: true });
    expect(await errorOf(await app.call('/api/auth/setup', { method: 'POST', headers, body: account }))).toBe('setupCode');
    expect(await errorOf(await app.call('/api/auth/setup', { method: 'POST', headers, body: { ...account, setupCode: 'a guess' } }))).toBe('setupCode');
    const claimed = await app.call('/api/auth/setup', { method: 'POST', headers, body: { ...account, setupCode: 'the-setup-code' } });
    expect(await claimed.json()).toMatchObject({ user: { role: 'owner' } });
  });

  it('refuses a second owner, even directly in the database', async () => {
    await app.join('owner');
    expect(await errorOf(await app.call('/api/auth/setup', { method: 'POST', body: { ...account, username: 'second' } }))).toBe('alreadySetUp');
    expect(() => app.db.prepare("INSERT INTO users (id, username, password_hash, created_at, role) VALUES ('x', 'x', 'x', '', 'owner')").run()).toThrow();
  });

  it('refuses easily guessed passwords', async () => {
    expect(await errorOf(await app.call('/api/auth/setup', { method: 'POST', body: { username: 'owner', password: 'Password123456' } }))).toBe('weakPassword');
    expect(isGuessable('owner-owner-1', 'owner')).toBe(true);
    expect(isGuessable('aaaaaaaaaaaaaa', 'owner')).toBe(true);
    expect(isGuessable(PASSWORD, 'owner')).toBe(false);
  });
});

describe('two-step sign-in', () => {
  it('matches the RFC 6238 test vectors', () => {
    // "12345678901234567890" in base32, from the RFC's appendix, cut to six digits.
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    expect(codeAt(secret, stepAt(59_000))).toBe('287082');
    expect(codeAt(secret, stepAt(1_111_111_109_000))).toBe('081804');
    expect(codeAt(secret, stepAt(20_000_000_000_000))).toBe('353130');
  });

  it('accepts each code once, within one step of drift', () => {
    const db = openDatabase(null);
    db.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES ('u', 'u', 'x', '')").run();
    let now = 1_800_000_000_000;
    const twoFactor = new TwoFactor(db, new Vault(randomBytes(32)), () => now);
    const { secret } = twoFactor.start('u', 'u');
    const stored = db.prepare('SELECT totp_secret FROM users').get() as { totp_secret: string };
    expect(stored.totp_secret).not.toContain(secret);

    const [recovery = ''] = twoFactor.enable('u', codeAt(secret, stepAt(now)));
    expect(twoFactor.verify('u', codeAt(secret, stepAt(now)))).toBe(false);
    now += 30_000;
    expect(twoFactor.verify('u', codeAt(secret, stepAt(now)))).toBe(true);
    expect(twoFactor.verify('u', codeAt(secret, stepAt(now)))).toBe(false);
    now += 300_000;
    expect(twoFactor.verify('u', codeAt(secret, stepAt(now) - 2))).toBe(false);
    expect(twoFactor.verify('u', recovery.toUpperCase())).toBe(true);
    expect(twoFactor.verify('u', recovery)).toBe(false);
    expect(twoFactor.recoveryCodesLeft('u')).toBe(7);
    db.close();
  });

  it('is required at sign-in once on, and needs the password to change', async () => {
    const app = await startTestServer();
    const cookie = await app.join('owner');
    const post = (path: string, body: unknown) => app.call(path, { method: 'POST', cookie, body });
    expect(await errorOf(await post('/api/account/two-factor/start', { password: 'wrong password' }))).toBe('invalidLogin');
    const { secret } = (await (await post('/api/account/two-factor/start', { password: PASSWORD })).json()) as { secret: string };
    expect(await errorOf(await post('/api/account/two-factor/enable', { code: '12345' }))).toBe('invalidCode');
    const { recoveryCodes } = (await (await post('/api/account/two-factor/enable', { code: codeAt(secret, stepAt(Date.now())) })).json()) as { recoveryCodes: string[] };

    const logIn = (code?: string) => app.call('/api/auth/login', { method: 'POST', body: { username: 'owner', password: PASSWORD, code } });
    expect(await errorOf(await logIn())).toBe('codeRequired');
    expect(await errorOf(await logIn('000000'))).toBe('invalidCode');
    expect((await logIn(recoveryCodes[0])).status).toBe(200);
    expect(await errorOf(await post('/api/account/two-factor/disable', { password: PASSWORD }))).toBe('codeRequired');
    expect((await post('/api/account/two-factor/disable', { password: PASSWORD, code: recoveryCodes[1] })).status).toBe(200);
    expect((await logIn()).status).toBe(200);
    app.close();
  }, 20_000);
});

describe('sessions and requests', () => {
  it('lists devices without their tokens and signs one out', async () => {
    const app = await startTestServer();
    const first = await app.join('owner');
    const second = cookieOf(await app.call('/api/auth/login', { method: 'POST', headers: { 'user-agent': 'Phone' }, body: { username: 'owner', password: PASSWORD } }));
    const text = await (await app.call('/api/account', { cookie: first })).text();
    expect(text).not.toContain('token');
    const { devices } = JSON.parse(text) as { devices: { id: string; userAgent: string; current: boolean }[] };
    const phone = devices.find((device) => device.userAgent === 'Phone');
    expect(phone?.current).toBe(false);
    expect((await app.call(`/api/account/devices/${phone?.id}`, { method: 'DELETE', cookie: first })).status).toBe(200);
    expect((await app.call('/api/account', { cookie: second })).status).toBe(401);
    expect((await app.call('/api/account', { cookie: first })).status).toBe(200);
    app.close();
  });

  it('counts sign-in attempts per visitor behind a trusted proxy, and ignores the header otherwise', async () => {
    const attempts = async (trustProxy: boolean) => {
      const app = await startTestServer({ trustProxy });
      const statuses: number[] = [];
      for (let index = 0; index < 11; index += 1) {
        const response = await app.call('/api/auth/login', { method: 'POST', headers: { 'x-forwarded-for': `spoofed, 10.0.0.${index}` }, body: {} });
        statuses.push(response.status);
      }
      app.close();
      return statuses.at(-1);
    };
    expect(await attempts(true)).toBe(401);
    expect(await attempts(false)).toBe(429);
  });

  it('does not forgive failed guesses after a successful sign-in from the same address', async () => {
    const app = await startTestServer();
    await app.join('owner');
    const logIn = (password: string) => app.call('/api/auth/login', { method: 'POST', body: { username: 'owner', password } });
    app.db.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES ('x', 'broken', 'x', '')").run();
    const guess = () => app.call('/api/auth/login', { method: 'POST', body: { username: 'broken', password: 'x' } });
    for (let index = 0; index < 9; index += 1) await guess();
    expect((await logIn(PASSWORD)).status).toBe(200);
    expect((await guess()).status).toBe(401);
    expect((await guess()).status).toBe(429);
    app.close();
  });

  it('answers odd request paths without failing', async () => {
    const app = await startTestServer();
    expect((await app.call('//')).status).toBe(404);
    expect((await app.call('/api/admin/members/constructor')).status).toBe(401);
    app.close();
  });

  it('drops the oldest previews instead of filling the memory', () => {
    const previews = new PreviewStore();
    const page = 'x'.repeat(50 * 1024 * 1024);
    const ids = ['a', 'b', 'c'].map((user) => previews.put(user, page));
    expect(previews.get('a', ids[0]!)).toBeNull();
    expect(previews.get('c', ids[2]!)).toHaveLength(page.length);
  });
});

describe('vault', () => {
  it('rejects altered text and other keys', () => {
    const vault = new Vault(randomBytes(32));
    const sealed = vault.seal('secret');
    expect(vault.open(sealed)).toBe('secret');
    const altered = Buffer.from(sealed, 'base64');
    altered[altered.length - 1]! ^= 1;
    expect(() => vault.open(altered.toString('base64'))).toThrow();
    expect(() => new Vault(randomBytes(32)).open(sealed)).toThrow();
  });
});

describe('release check', () => {
  it('names files that differ from the release list', async () => {
    const root = mkdtempSync(joinPath(tmpdir(), 'intentora-release-'));
    expect(await checkRelease(root)).toEqual({ status: 'source' });
    writeFileSync(joinPath(root, 'app.js'), 'original');
    // SHA-256 of "original".
    const files = { 'app.js': '0682c5f2076f099c34cfdd15a9e063849ed437a49677e6fcc5b4198c76575be5' };
    writeFileSync(joinPath(root, 'release.json'), JSON.stringify({ version: '1.0.0', files }));
    expect(await checkRelease(root)).toEqual({ status: 'intact', version: '1.0.0' });
    writeFileSync(joinPath(root, 'app.js'), 'altered');
    expect(await checkRelease(root)).toEqual({ status: 'changed', version: '1.0.0', files: ['app.js'] });
    rmSync(root, { recursive: true });
  });
});
