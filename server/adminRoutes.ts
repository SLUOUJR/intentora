import { z } from 'zod';
import { listEvents, record, type AuditAction } from './audit.js';
import { addressOf, requireUserForApi, type Context, type Services } from './context.js';
import { transaction, type Database } from './db.js';
import { HttpError, readJson, sendJson } from './http.js';
import { createInvite, createResetLink, listInvites, listMembers, readSignupMode, requireManageable, revokeInvite, SIGNUP_MODES, writeSignupMode } from './members.js';
import { assignPlan, cancelRequest, expirySchema, listPlans, requirePlan, updatePlan } from './plans.js';
import { deleteUserSessions, type SessionUser } from './sessions.js';

const MAX_BYTES = 10_000;
const planIdSchema = z.string().max(40);
const memberSchema = z.object({ role: z.enum(['admin', 'member']).optional(), status: z.enum(['active', 'suspended']).optional() });
const assignmentSchema = z.object({ planId: planIdSchema, expiresAt: expirySchema });
const decisionSchema = z.discriminatedUnion('decision', [z.object({ decision: z.literal('approve'), expiresAt: expirySchema }), z.object({ decision: z.literal('decline') })]);
const inviteSchema = z.object({ planId: planIdSchema.nullable() });
const signupSchema = z.object({ signup: z.enum(SIGNUP_MODES) });

async function parseBody<T>(context: Context, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await readJson(context.request, MAX_BYTES));
  if (!parsed.success) throw new HttpError(422, 'invalidRequest');
  return parsed.data;
}

function totals(db: Database): unknown {
  return db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM users) AS members,
         (SELECT COUNT(DISTINCT user_id) FROM sessions WHERE last_seen_at > ?) AS activeThisWeek,
         (SELECT COUNT(*) FROM projects) AS projects,
         (SELECT COALESCE(SUM(octet_length(data)), 0) FROM projects) + (SELECT COALESCE(SUM(octet_length(data)), 0) FROM project_versions)
         + (SELECT COALESCE(SUM(octet_length(data)), 0) FROM library_blocks) AS storageBytes`,
    )
    .get(new Date(Date.now() - 7 * 86_400_000).toISOString());
}

function listRequests(db: Database): unknown[] {
  return db
    .prepare('SELECT plan_requests.id, user_id AS userId, username, plan_id AS planId, note, plan_requests.created_at AS createdAt FROM plan_requests JOIN users ON users.id = user_id ORDER BY plan_requests.created_at')
    .all();
}

// Admin answers carry counts and sizes only; nothing here reads what a member designed.
export async function handleAdmin(services: Services, context: Context): Promise<void> {
  const { db } = services;
  const { method, path, query, response } = context;
  const actor = requireUserForApi(services, context);
  // The same answer as an unknown path, so members cannot map the admin API.
  if (actor.role === 'member') throw new HttpError(404, 'notFound');
  const address = addressOf(services, context);
  const log = (action: AuditAction, targetId: string | null = null, detail = '') => record(db, action, { actorId: actor.id, targetId, detail, address });
  const done = (body: unknown = { ok: true }, status = 200) => sendJson(response, status, body);
  const [section, id, action] = path.slice('/api/admin/'.length).split('/');
  const route = `${method} ${section ?? ''}${id ? '/:id' : ''}${action ? `/${action}` : ''}`;

  switch (route) {
    case 'GET overview':
      done({ totals: totals(db), signup: readSignupMode(db), plans: listPlans(db), requests: listRequests(db), invites: listInvites(db), release: await services.release() });
      return;
    case 'GET members':
      done(listMembers(db, (query.get('search') ?? '').slice(0, 64), Math.max(0, Number.parseInt(query.get('offset') ?? '0', 10) || 0)));
      return;
    case 'GET activity':
      done(listEvents(db, Number.parseInt(query.get('before') ?? '', 10) || Number.MAX_SAFE_INTEGER));
      return;
    case 'PUT signup': {
      requireOwner(actor);
      const { signup } = await parseBody(context, signupSchema);
      writeSignupMode(db, signup);
      log('signupChanged', null, signup);
      done();
      return;
    }
    case 'PUT plans/:id': {
      requireOwner(actor);
      const plan = updatePlan(db, id ?? '', await readJson(context.request, MAX_BYTES));
      log('planEdited', null, plan.id);
      done({ plan });
      return;
    }
    case 'POST invites': {
      const { planId } = await parseBody(context, inviteSchema);
      if (planId) requirePlan(db, planId);
      const token = createInvite(db, planId);
      log('inviteCreated', null, planId ?? '');
      done({ token }, 201);
      return;
    }
    case 'DELETE invites/:id':
      revokeInvite(db, id ?? '');
      log('inviteRevoked');
      done();
      return;
    case 'POST requests/:id': {
      const decision = await parseBody(context, decisionSchema);
      const request = db.prepare('SELECT user_id AS userId, plan_id AS planId FROM plan_requests WHERE id = ?').get(id ?? '') as { userId: string; planId: string } | undefined;
      if (!request) throw new HttpError(404, 'notFound');
      requireManageable(db, actor, request.userId);
      transaction(db, () => {
        if (decision.decision === 'approve') assignPlan(db, request.userId, request.planId, decision.expiresAt);
        cancelRequest(db, request.userId);
        log(decision.decision === 'approve' ? 'planAssigned' : 'planDeclined', request.userId, request.planId);
      });
      done();
      return;
    }
  }

  if (section !== 'members' || !id) throw new HttpError(404, 'notFound');
  const target = requireManageable(db, actor, id);
  switch (route) {
    case 'PATCH members/:id': {
      const { role, status } = await parseBody(context, memberSchema);
      if (role && role !== target.role) {
        requireOwner(actor);
        db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
        log('roleChanged', target.id, role);
      }
      if (status) {
        db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, target.id);
        if (status === 'suspended') deleteUserSessions(db, target.id);
        log(status === 'suspended' ? 'suspended' : 'restored', target.id);
      }
      done();
      return;
    }
    case 'PUT members/:id/plan': {
      const { planId, expiresAt } = await parseBody(context, assignmentSchema);
      transaction(db, () => {
        assignPlan(db, target.id, planId, expiresAt);
        cancelRequest(db, target.id);
        log('planAssigned', target.id, planId);
      });
      done();
      return;
    }
    case 'POST members/:id/reset-link': {
      const token = createResetLink(db, target.id);
      log('resetLinkCreated', target.id);
      done({ token }, 201);
      return;
    }
    case 'DELETE members/:id':
      requireOwner(actor);
      db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
      log('accountDeleted');
      done();
      return;
    default:
      throw new HttpError(404, 'notFound');
  }
}

function requireOwner(actor: SessionUser): void {
  if (actor.role !== 'owner') throw new HttpError(403, 'forbidden');
}
