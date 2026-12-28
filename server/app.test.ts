// @vitest-environment node
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSampleProject } from '../src/model/sample';
import { createApp } from './app';
import { openDatabase, type Database } from './db';
import { Vault } from './vault';

let server: Server;
let base: string;
let db: Database;

beforeEach(async () => {
  db = openDatabase(null);
  const handle = createApp({ db, staticDir: null, vault: new Vault(randomBytes(32)), log: () => undefined });
  server = createServer((request, response) => void handle(request, response));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  server.close();
  db.close();
});

function call(path: string, { method = 'GET', body, cookie, headers = {} }: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  return fetch(base + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), 'x-intentora': '1', ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function cookieOf(response: Response): string {
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

async function setUp(): Promise<string> {
  const response = await call('/api/auth/setup', { method: 'POST', body: { username: 'sluoujr', password: 'correct horse battery' } });
  expect(response.status).toBe(201);
  return cookieOf(response);
}

describe('auth', () => {
  it('asks for setup until the first account exists, then closes setup', async () => {
    expect(await (await call('/api/auth/state')).json()).toEqual({ setupRequired: true, setupCodeRequired: false, signup: 'invite', user: null });
    const cookie = await setUp();
    expect(await (await call('/api/auth/state', { cookie })).json()).toMatchObject({ setupRequired: false, user: { username: 'sluoujr' } });
    const again = await call('/api/auth/setup', { method: 'POST', body: { username: 'intruder', password: 'another long password' } });
    expect(again.status).toBe(409);
  });

  it('sets an HttpOnly, SameSite=Strict session cookie and stores only a hashed password', async () => {
    const response = await call('/api/auth/setup', { method: 'POST', body: { username: 'sluoujr', password: 'correct horse battery' } });
    const header = response.headers.get('set-cookie') ?? '';
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Strict');
    expect(header).not.toContain('Secure');
    const row = db.prepare('SELECT password_hash FROM users').get() as { password_hash: string };
    expect(row.password_hash).toMatch(/^scrypt\$131072\$8\$1\$/);
    expect(row.password_hash).not.toContain('correct horse');
  });

  it('logs in with the right password only and logs out', async () => {
    await setUp();
    const wrong = await call('/api/auth/login', { method: 'POST', body: { username: 'sluoujr', password: 'wrong password!' } });
    expect(wrong.status).toBe(401);
    const unknown = await call('/api/auth/login', { method: 'POST', body: { username: 'nobody', password: 'wrong password!' } });
    expect(await unknown.json()).toEqual(await wrong.json());
    const ok = await call('/api/auth/login', { method: 'POST', body: { username: 'SLUOUJR', password: 'correct horse battery' } });
    expect(ok.status).toBe(200);
    const cookie = cookieOf(ok);
    await call('/api/auth/logout', { method: 'POST', cookie });
    expect(await (await call('/api/auth/state', { cookie })).json()).toMatchObject({ user: null });
  });

  it('rate-limits repeated login attempts', async () => {
    await setUp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 12; attempt += 1) {
      statuses.push((await call('/api/auth/login', { method: 'POST', body: { username: 'sluoujr', password: 'nope nope nope' } })).status);
    }
    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    // Ten real scrypt hashes take several seconds on a busy machine.
  }, 20_000);

  it('rejects writes without the same-site header or from another site', async () => {
    const missing = await fetch(`${base}/api/auth/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'a', password: 'b' }) });
    expect(missing.status).toBe(403);
    const crossSite = await call('/api/auth/setup', { method: 'POST', body: {}, headers: { 'sec-fetch-site': 'cross-site' } });
    expect(crossSite.status).toBe(403);
    const form = await fetch(`${base}/api/auth/setup`, { method: 'POST', headers: { 'x-intentora': '1', 'content-type': 'text/plain' }, body: '{}' });
    expect(form.status).toBe(415);
  });

  it('changes the password and signs out other devices', async () => {
    const first = await setUp();
    const second = cookieOf(await call('/api/auth/login', { method: 'POST', body: { username: 'sluoujr', password: 'correct horse battery' } }));
    const changed = await call('/api/auth/password', { method: 'POST', cookie: first, body: { currentPassword: 'correct horse battery', newPassword: 'an even longer passphrase' } });
    expect(changed.status).toBe(200);
    expect(await (await call('/api/auth/state', { cookie: second })).json()).toMatchObject({ user: null });
    expect(await (await call('/api/auth/state', { cookie: first })).json()).toMatchObject({ user: { username: 'sluoujr' } });
  });
});

describe('projects', () => {
  it('requires a session', async () => {
    expect((await call('/api/projects')).status).toBe(401);
  });

  it('creates, lists, saves and deletes projects with server-owned ids', async () => {
    const cookie = await setUp();
    const sample = createSampleProject();
    const created = await call('/api/projects', { method: 'POST', cookie, body: sample });
    expect(created.status).toBe(201);
    const { project } = (await created.json()) as { project: { id: string; name: string } };
    expect(project.id).not.toBe(sample.id);

    const list = (await (await call('/api/projects', { cookie })).json()) as { projects: { id: string; pageCount: number; thumbnail: { shapes: unknown[] } }[] };
    expect(list.projects).toHaveLength(1);
    expect(list.projects[0]).toMatchObject({ id: project.id, pageCount: sample.pages.length });
    expect(list.projects[0]?.thumbnail.shapes.length).toBeGreaterThan(0);

    const saved = await call(`/api/projects/${project.id}`, { method: 'PUT', cookie, body: { ...sample, name: 'Renamed' } });
    expect(((await saved.json()) as { project: { id: string; name: string } }).project).toMatchObject({ id: project.id, name: 'Renamed' });

    expect((await call(`/api/projects/${project.id}`, { method: 'DELETE', cookie })).status).toBe(200);
    expect((await call(`/api/projects/${project.id}`, { cookie })).status).toBe(404);
  });

  it('validates project data on the server', async () => {
    const cookie = await setUp();
    const response = await call('/api/projects', { method: 'POST', cookie, body: { ...createSampleProject(), pages: [] } });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'invalidProject' });
  });

  it("keeps each user's projects private", async () => {
    const cookie = await setUp();
    const { project } = (await (await call('/api/projects', { method: 'POST', cookie, body: createSampleProject() })).json()) as { project: { id: string } };
    db.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES ('u2', 'other', 'x', '')").run();
    db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, 'u2', '', '9999')").run(
      (await import('node:crypto')).createHash('sha256').update('other-token').digest('hex'),
    );
    const other = 'intentora_session=other-token';
    expect((await call(`/api/projects/${project.id}`, { cookie: other })).status).toBe(404);
    expect((await call(`/api/projects/${project.id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect(((await (await call('/api/projects', { cookie: other })).json()) as { projects: unknown[] }).projects).toHaveLength(0);
  });
});

function signInAsOther(): string {
  db.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES ('u2', 'other', 'x', '')").run();
  db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, 'u2', '', '9999')").run(createHash('sha256').update('other-token').digest('hex'));
  return 'intentora_session=other-token';
}

describe('versions', () => {
  it('saves, reads and deletes versions, for the owner only', async () => {
    const cookie = await setUp();
    const sample = createSampleProject();
    const { project } = (await (await call('/api/projects', { method: 'POST', cookie, body: sample })).json()) as { project: { id: string } };
    const path = `/api/projects/${project.id}/versions`;
    const created = await call(path, { method: 'POST', cookie, body: { name: 'First', kind: 'manual', project: sample } });
    expect(created.status).toBe(201);
    const { version } = (await created.json()) as { version: { id: string } };
    expect(await (await call(`${path}/${version.id}`, { cookie })).json()).toMatchObject({ project: { id: project.id, name: sample.name } });

    const other = signInAsOther();
    expect(await (await call(path, { cookie: other })).json()).toEqual({ versions: [] });
    expect((await call(`${path}/${version.id}`, { cookie: other })).status).toBe(404);
    expect((await call(`${path}/${version.id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect((await call(path, { method: 'POST', cookie: other, body: { name: 'x', kind: 'manual', project: sample } })).status).toBe(404);

    expect((await call(`${path}/${version.id}`, { method: 'DELETE', cookie })).status).toBe(200);
    expect(await (await call(path, { cookie })).json()).toEqual({ versions: [] });
  });

  it('skips repeated prompt versions and keeps named ones when the history is full', async () => {
    const cookie = await setUp();
    const sample = createSampleProject();
    const { project } = (await (await call('/api/projects', { method: 'POST', cookie, body: sample })).json()) as { project: { id: string } };
    const path = `/api/projects/${project.id}/versions`;
    const save = (name: string, kind: 'manual' | 'prompt', projectName: string) => call(path, { method: 'POST', cookie, body: { name, kind, project: { ...sample, name: projectName } } });
    await save('Keep me', 'manual', 'v0');
    for (let index = 0; index < 42; index += 1) await save(`Prompt ${index}`, 'prompt', `v${index}`);
    await save('Repeat', 'prompt', 'v41');
    const { versions } = (await (await call(path, { cookie })).json()) as { versions: { name: string }[] };
    expect(versions).toHaveLength(40);
    expect(versions[0]?.name).toBe('Prompt 41');
    expect(versions.at(-1)?.name).toBe('Keep me');
  });
});

describe('settings and blocks', () => {
  it('stores settings per user', async () => {
    const cookie = await setUp();
    expect(await (await call('/api/settings', { cookie })).json()).toEqual({ settings: null });
    const saved = await call('/api/settings', { method: 'PUT', cookie, body: { canvas: { snap: true } } });
    expect(await saved.json()).toMatchObject({ settings: { canvas: { snap: true, gridSize: 8 } } });
    expect(await (await call('/api/settings', { cookie: signInAsOther() })).json()).toEqual({ settings: null });
    expect((await call('/api/settings', { method: 'PUT', body: {} })).status).toBe(401);
  });

  it('validates blocks and keeps them private', async () => {
    const cookie = await setUp();
    const block = { name: 'Hero', direction: 'ltr', height: { desktop: 10, mobile: 10 }, elements: createSampleProject().pages[0]?.elements.slice(0, 1) };
    expect((await call('/api/blocks', { method: 'POST', cookie, body: { ...block, elements: [] } })).status).toBe(422);
    const { block: saved } = (await (await call('/api/blocks', { method: 'POST', cookie, body: block })).json()) as { block: { id: string } };
    const other = signInAsOther();
    expect(await (await call('/api/blocks', { cookie: other })).json()).toEqual({ blocks: [] });
    expect((await call(`/api/blocks/${saved.id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect((await call(`/api/blocks/${saved.id}`, { method: 'DELETE', cookie })).status).toBe(200);
  });
});

describe('previews', () => {
  it('serves a generated site under its own sandboxing policy, to its owner only', async () => {
    const cookie = await setUp();
    const created = await call('/api/previews', { method: 'POST', cookie, body: { html: '<!DOCTYPE html><p>Built</p>' } });
    const { url } = (await created.json()) as { url: string };
    const page = await call(url, { cookie });
    expect(await page.text()).toContain('Built');
    expect(page.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    expect(page.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect((await call(url)).status).toBe(404);
  });

  it('sends security headers with API responses', async () => {
    const response = await call('/api/auth/state');
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });
});
