// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSampleProject } from '../src/model/sample';
import { openDatabase } from './db';
import { currentPlan } from './plans';
import { cookieOf, PASSWORD, startTestServer, type TestServer } from './testServer';

let app: TestServer;
let owner: string;

beforeEach(async () => {
  app = await startTestServer();
  owner = await app.join('owner');
});
afterEach(() => app.close());

const send = (cookie: string, method: string, path: string, body?: unknown) => app.call(path, { method, cookie, body });
const errorOf = async (response: Response) => ((await response.json()) as { error: string }).error;
const idOf = (username: string) => (app.db.prepare('SELECT id FROM users WHERE username = ?').get(username) as { id: string }).id;
const yearAhead = () => new Date(Date.now() + 365 * 86_400_000).toISOString();

describe('joining', () => {
  it('is by invitation unless the owner opens it', async () => {
    const body = { username: 'visitor', password: PASSWORD };
    expect(await errorOf(await app.call('/api/auth/signup', { method: 'POST', body }))).toBe('signupClosed');
    expect((await send(owner, 'PUT', '/api/admin/signup', { signup: 'open' })).status).toBe(200);
    const joined = await app.call('/api/auth/signup', { method: 'POST', body: { ...body, role: 'owner' } });
    expect(await joined.json()).toMatchObject({ user: { username: 'visitor', role: 'member' } });
    expect(await errorOf(await app.call('/api/auth/signup', { method: 'POST', body: { ...body, username: 'VISITOR' } }))).toBe('usernameTaken');
  });

  it('spends an invitation once and applies its plan', async () => {
    const { token } = (await (await send(owner, 'POST', '/api/admin/invites', { planId: 'pro' })).json()) as { token: string };
    const signUp = (username: string) => app.call('/api/auth/signup', { method: 'POST', body: { username, password: PASSWORD, token } });
    // A taken username must not use up the invitation.
    expect(await errorOf(await signUp('owner'))).toBe('usernameTaken');
    const member = cookieOf(await signUp('guest'));
    expect(await (await app.call('/api/account', { cookie: member })).json()).toMatchObject({ plan: { id: 'pro' }, usage: { projects: 0 } });
    expect(await errorOf(await signUp('second'))).toBe('linkExpired');
  });
});

describe('plans', () => {
  it('stops new projects at the limit without touching existing ones', async () => {
    const member = await app.join('member');
    const sample = createSampleProject();
    const ids: string[] = [];
    for (let index = 0; index < 3; index += 1) {
      ids.push(((await (await send(member, 'POST', '/api/projects', sample)).json()) as { project: { id: string } }).project.id);
    }
    expect(await errorOf(await send(member, 'POST', '/api/projects', sample))).toBe('tooManyProjects');

    await send(owner, 'PUT', '/api/admin/plans/free', { name: 'Free', isDefault: true, limits: { projects: 1, versions: 10, blocks: 10, storageBytes: 1000 } });
    expect(await errorOf(await send(member, 'PUT', `/api/projects/${ids[0]}`, { ...sample, description: 'x'.repeat(500) }))).toBe('storageFull');
    expect((await send(member, 'PUT', `/api/projects/${ids[0]}`, { ...sample, pages: sample.pages.slice(0, 1) })).status).toBe(200);
    expect((await app.call(`/api/projects/${ids[1]}`, { cookie: member })).status).toBe(200);
    expect((await send(owner, 'POST', '/api/projects', sample)).status).toBe(201);
  });

  it('keeps the version history when a plan gets smaller', async () => {
    const member = await app.join('member');
    const sample = createSampleProject();
    const { project } = (await (await send(member, 'POST', '/api/projects', sample)).json()) as { project: { id: string } };
    const save = (name: string) => send(member, 'POST', `/api/projects/${project.id}/versions`, { name, kind: 'manual', project: { ...sample, name } });
    for (const name of ['a', 'b', 'c', 'd']) await save(name);
    await send(owner, 'PUT', '/api/admin/plans/free', { name: 'Free', isDefault: true, limits: { projects: 3, versions: 1, blocks: 10, storageBytes: 52_428_800 } });
    await save('e');
    const { versions } = (await (await app.call(`/api/projects/${project.id}/versions`, { cookie: member })).json()) as { versions: { name: string }[] };
    expect(versions.map((version) => version.name)).toEqual(['e', 'd', 'c', 'b']);
  });

  it('falls back to the default plan when a subscription ends', async () => {
    await app.join('member');
    const id = idOf('member');
    expect((await send(owner, 'PUT', `/api/admin/members/${id}/plan`, { planId: 'studio', expiresAt: yearAhead() })).status).toBe(200);
    expect(currentPlan(app.db, id).plan?.id).toBe('studio');
    expect(currentPlan(app.db, id, new Date(Date.now() + 366 * 86_400_000)).plan?.id).toBe('free');
    expect((await send(owner, 'PUT', `/api/admin/members/${id}/plan`, { planId: 'studio', expiresAt: '2020-01-01T00:00:00Z' })).status).toBe(422);
  });

  it('turns a request into a plan when it is approved', async () => {
    const member = await app.join('member');
    expect(await errorOf(await send(member, 'POST', '/api/account/plan-request', { planId: 'free', note: '' }))).toBe('samePlan');
    await send(member, 'POST', '/api/account/plan-request', { planId: 'pro', note: 'For a client' });
    const { requests } = (await (await app.call('/api/admin/overview', { cookie: owner })).json()) as { requests: { id: string; username: string; note: string }[] };
    expect(requests).toMatchObject([{ username: 'member', note: 'For a client' }]);
    await send(owner, 'POST', `/api/admin/requests/${requests[0]!.id}`, { decision: 'approve', expiresAt: null });
    expect(await (await app.call('/api/account', { cookie: member })).json()).toMatchObject({ plan: { id: 'pro' }, request: null });
  });

  it('always keeps one default plan and rejects limits beyond the ceilings', async () => {
    const limits = { projects: 3, versions: 10, blocks: 10, storageBytes: 1000 };
    expect(await errorOf(await send(owner, 'PUT', '/api/admin/plans/free', { name: 'Free', isDefault: false, limits }))).toBe('defaultPlan');
    expect(await errorOf(await send(owner, 'PUT', '/api/admin/plans/free', { name: 'Free', isDefault: true, limits: { ...limits, projects: 501 } }))).toBe('invalidPlan');
    expect((await send(owner, 'PUT', '/api/admin/plans/pro', { name: 'Pro', isDefault: true, limits })).status).toBe(200);
    expect(app.db.prepare('SELECT id FROM plans WHERE is_default = 1').all()).toEqual([{ id: 'pro' }]);
  });
});

describe('administration', () => {
  it('is hidden from members and signed-out visitors', async () => {
    const member = await app.join('member');
    const attempts: [string, string][] = [
      ['GET', '/api/admin/overview'],
      ['GET', '/api/admin/members'],
      ['GET', '/api/admin/activity'],
      ['PUT', '/api/admin/signup'],
      ['POST', '/api/admin/invites'],
      ['PUT', '/api/admin/plans/free'],
      ['PATCH', `/api/admin/members/${idOf('owner')}`],
      ['DELETE', `/api/admin/members/${idOf('owner')}`],
    ];
    for (const [method, path] of attempts) {
      const body = method === 'GET' || method === 'DELETE' ? undefined : {};
      expect((await send(member, method, path, body)).status, path).toBe(404);
      expect((await app.call(path, { method, body })).status, path).toBe(401);
    }
  });

  it('keeps admins away from the owner, other admins and owner settings', async () => {
    const admin = await app.join('admin');
    await app.join('peer');
    await app.join('member');
    for (const name of ['admin', 'peer']) await send(owner, 'PATCH', `/api/admin/members/${idOf(name)}`, { role: 'admin' });
    for (const name of ['owner', 'peer', 'admin']) {
      expect((await send(admin, 'PATCH', `/api/admin/members/${idOf(name)}`, { status: 'suspended' })).status, name).toBe(403);
      expect((await send(admin, 'POST', `/api/admin/members/${idOf(name)}/reset-link`)).status, name).toBe(403);
    }
    expect((await send(admin, 'PATCH', `/api/admin/members/${idOf('member')}`, { role: 'admin' })).status).toBe(403);
    expect((await send(admin, 'PUT', '/api/admin/signup', { signup: 'invite' })).status).toBe(403);
    expect((await send(admin, 'DELETE', `/api/admin/members/${idOf('member')}`)).status).toBe(403);
    expect((await send(owner, 'PATCH', `/api/admin/members/${idOf('member')}`, { role: 'owner' })).status).toBe(422);
    expect((await send(admin, 'PATCH', `/api/admin/members/${idOf('member')}`, { status: 'suspended' })).status).toBe(200);
  });

  it('ends the sessions of a suspended member at once', async () => {
    const member = await app.join('member');
    await send(owner, 'PATCH', `/api/admin/members/${idOf('member')}`, { status: 'suspended' });
    expect((await app.call('/api/projects', { cookie: member })).status).toBe(401);
    expect(await errorOf(await app.call('/api/auth/login', { method: 'POST', body: { username: 'member', password: PASSWORD } }))).toBe('suspended');
    await send(owner, 'PATCH', `/api/admin/members/${idOf('member')}`, { status: 'active' });
    expect((await app.call('/api/auth/login', { method: 'POST', body: { username: 'member', password: PASSWORD } })).status).toBe(200);
  });

  it('resets a password through a link that works once', async () => {
    const member = await app.join('member');
    const { token } = (await (await send(owner, 'POST', `/api/admin/members/${idOf('member')}/reset-link`)).json()) as { token: string };
    const reset = () => app.call('/api/auth/reset', { method: 'POST', body: { token, password: 'a brand new passphrase' } });
    expect((await reset()).status).toBe(200);
    expect((await reset()).status).toBe(410);
    expect((await app.call('/api/projects', { cookie: member })).status).toBe(401);
    expect((await app.call('/api/auth/login', { method: 'POST', body: { username: 'member', password: 'a brand new passphrase' } })).status).toBe(200);
  });

  it('shows sizes and counts but never what members designed', async () => {
    const member = await app.join('member');
    await send(member, 'POST', '/api/projects', { ...createSampleProject(), name: 'Private launch' });
    for (const path of ['overview', 'members?search=mem', 'activity']) {
      expect(await (await app.call(`/api/admin/${path}`, { cookie: owner })).text()).not.toContain('Private launch');
    }
    const { members, total } = (await (await app.call('/api/admin/members?search=_', { cookie: owner })).json()) as { members: unknown[]; total: number };
    expect([members.length, total]).toEqual([0, 0]);
  });
});

describe('leaving', () => {
  it('exports and deletes an account with everything in it', async () => {
    const member = await app.join('member');
    await send(member, 'POST', '/api/projects', createSampleProject());
    expect(await (await app.call('/api/account/export', { cookie: member })).json()).toMatchObject({ username: 'member', projects: [{ name: createSampleProject().name }] });
    expect(await errorOf(await send(member, 'POST', '/api/account/delete', { password: 'not the password' }))).toBe('invalidLogin');
    expect((await send(member, 'POST', '/api/account/delete', { password: PASSWORD })).status).toBe(200);
    expect(app.db.prepare('SELECT COUNT(*) AS count FROM projects').get()).toEqual({ count: 0 });
    expect(await errorOf(await send(owner, 'POST', '/api/account/delete', { password: PASSWORD }))).toBe('ownerAccount');
  });
});

describe('upgrading a 0.0.3 database', () => {
  it('makes the first account the owner and keeps its session and projects', () => {
    const folder = mkdtempSync(joinPath(tmpdir(), 'intentora-upgrade-'));
    openDatabase(folder).close();
    const old = new DatabaseSync(joinPath(folder, 'intentora.db'));
    // Back to the 0.0.3 layout: drop what the new migration adds.
    old.exec(`DROP TABLE instance_settings; DROP TABLE audit_events; DROP TABLE access_links; DROP TABLE plan_requests; DROP TABLE subscriptions; DROP TABLE plans; DROP TABLE recovery_codes;
      DROP INDEX users_single_owner; DROP INDEX sessions_id;
      ALTER TABLE users DROP COLUMN role; ALTER TABLE users DROP COLUMN status; ALTER TABLE users DROP COLUMN totp_secret; ALTER TABLE users DROP COLUMN totp_enabled; ALTER TABLE users DROP COLUMN totp_last_step;
      ALTER TABLE sessions DROP COLUMN id; ALTER TABLE sessions DROP COLUMN last_seen_at; ALTER TABLE sessions DROP COLUMN user_agent;
      PRAGMA user_version = 2;
      INSERT INTO users VALUES ('u1', 'first', 'hash', '2026-12-22'), ('u2', 'second', 'hash', '2026-12-23');
      INSERT INTO sessions VALUES ('t1', 'u1', '2026-12-22', '2099-01-01'), ('t2', 'u2', '2026-12-23', '2099-01-01');
      INSERT INTO projects VALUES ('p1', 'u1', 'Kept', '{}', '', '');`);
    old.close();
    const db = openDatabase(folder);
    expect(db.prepare('SELECT username, role, status FROM users ORDER BY id').all()).toEqual([
      { username: 'first', role: 'owner', status: 'active' },
      { username: 'second', role: 'member', status: 'active' },
    ]);
    expect(db.prepare('SELECT COUNT(DISTINCT id) AS ids FROM sessions').get()).toEqual({ ids: 2 });
    expect(db.prepare('SELECT name FROM projects').all()).toEqual([{ name: 'Kept' }]);
    if (process.platform !== 'win32') expect(statSync(joinPath(folder, 'intentora.db')).mode & 0o077).toBe(0);
    db.close();
    rmSync(folder, { recursive: true });
  });
});
