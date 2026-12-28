import { z } from 'zod';
import type { Project } from '../src/model/schema.js';
import { listOwnEvents, record } from './audit.js';
import { addressOf, confirmIdentity, limitTo, requireUserForApi, type Context, type Services } from './context.js';
import { HttpError, isSecureRequest, readJson, sendJson } from './http.js';
import { listBlocks, readSettings } from './library.js';
import { cancelRequest, currentPlan, findRequest, listPlans, requestPlan, usageOf } from './plans.js';
import { clearedSessionCookie, deleteUserSessions, listDevices, revokeDevice, type SessionUser } from './sessions.js';
import { clearTwoFactor } from './twoFactor.js';

const MAX_BYTES = 10_000;
const DEVICE_PATH = /^\/api\/account\/devices\/([0-9a-f-]{32,36})$/i;
const codeSchema = z.object({ code: z.string().max(40) });

function exportData({ db }: Services, user: SessionUser): unknown {
  const projects = db.prepare('SELECT id, data FROM projects WHERE user_id = ? ORDER BY created_at').all(user.id) as { id: string; data: string }[];
  const versions = db.prepare('SELECT project_id, name, kind, created_at, data FROM project_versions WHERE user_id = ? ORDER BY created_at').all(user.id) as {
    project_id: string;
    name: string;
    kind: string;
    created_at: string;
    data: string;
  }[];
  return {
    username: user.username,
    exportedAt: new Date().toISOString(),
    settings: readSettings(db, user.id),
    blocks: listBlocks(db, user.id),
    projects: projects.map((row) => JSON.parse(row.data) as Project),
    versions: versions.map((row) => ({ projectId: row.project_id, name: row.name, kind: row.kind, createdAt: row.created_at, project: JSON.parse(row.data) as Project })),
  };
}

export async function handleAccount(services: Services, context: Context): Promise<void> {
  const { db, twoFactor, limits } = services;
  const { method, path, request, response, token } = context;
  const user = requireUserForApi(services, context);
  const address = addressOf(services, context);

  if (method === 'GET' && path === '/api/account') {
    sendJson(response, 200, {
      ...currentPlan(db, user.id),
      usage: usageOf(db, user.id),
      plans: listPlans(db),
      request: findRequest(db, user.id),
      twoFactor: twoFactor.isEnabled(user.id),
      recoveryCodesLeft: twoFactor.recoveryCodesLeft(user.id),
      devices: listDevices(db, user.id, token),
      events: listOwnEvents(db, user.id),
    });
    return;
  }
  if (method === 'GET' && path === '/api/account/export') {
    limitTo(limits.join, `export:${user.id}`);
    record(db, 'dataExported', { actorId: user.id, address });
    sendJson(response, 200, exportData(services, user), { 'content-disposition': 'attachment; filename="intentora-account.json"' });
    return;
  }
  if (path === '/api/account/plan-request') {
    if (method === 'POST') {
      const created = requestPlan(db, user.id, await readJson(request, MAX_BYTES));
      record(db, 'planRequested', { actorId: user.id, detail: created.planId, address });
      sendJson(response, 201, { request: created });
      return;
    }
    if (method === 'DELETE') {
      cancelRequest(db, user.id);
      sendJson(response, 200, { ok: true });
      return;
    }
  }
  const deviceId = DEVICE_PATH.exec(path)?.[1];
  if (method === 'DELETE' && deviceId) {
    revokeDevice(db, user.id, deviceId);
    record(db, 'sessionRevoked', { actorId: user.id, address });
    sendJson(response, 200, { ok: true });
    return;
  }
  if (method !== 'POST') throw new HttpError(deviceId ? 405 : 404, deviceId ? 'methodNotAllowed' : 'notFound');

  if (path === '/api/account/devices/sign-out-others') {
    deleteUserSessions(db, user.id, token);
    record(db, 'sessionRevoked', { actorId: user.id, detail: 'others', address });
    sendJson(response, 200, { ok: true });
  } else if (path === '/api/account/two-factor/start') {
    await confirmIdentity(services, user, await readJson(request, MAX_BYTES));
    sendJson(response, 200, twoFactor.start(user.id, user.username));
  } else if (path === '/api/account/two-factor/enable') {
    limitTo(limits.login, `code:${user.id}`);
    const parsed = codeSchema.safeParse(await readJson(request, MAX_BYTES));
    if (!parsed.success) throw new HttpError(401, 'invalidCode');
    const recoveryCodes = twoFactor.enable(user.id, parsed.data.code);
    // Sessions opened with the password alone do not outlive the switch.
    deleteUserSessions(db, user.id, token);
    record(db, 'twoFactorOn', { actorId: user.id, address });
    sendJson(response, 200, { recoveryCodes });
  } else if (path === '/api/account/two-factor/disable') {
    await confirmIdentity(services, user, await readJson(request, MAX_BYTES));
    clearTwoFactor(db, user.id);
    record(db, 'twoFactorOff', { actorId: user.id, address });
    sendJson(response, 200, { ok: true });
  } else if (path === '/api/account/delete') {
    if (user.role === 'owner') throw new HttpError(409, 'ownerAccount');
    await confirmIdentity(services, user, await readJson(request, MAX_BYTES));
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    record(db, 'accountDeleted', {});
    sendJson(response, 200, { ok: true }, { 'set-cookie': clearedSessionCookie(isSecureRequest(request)) });
  } else throw new HttpError(404, 'notFound');
}
