import type { Database } from './db.js';

export type AuditAction =
  | 'setup'
  | 'signup'
  | 'login'
  | 'loginFailed'
  | 'passwordChanged'
  | 'passwordReset'
  | 'twoFactorOn'
  | 'twoFactorOff'
  | 'sessionRevoked'
  | 'dataExported'
  | 'accountDeleted'
  | 'planRequested'
  | 'planAssigned'
  | 'planDeclined'
  | 'planEdited'
  | 'roleChanged'
  | 'suspended'
  | 'restored'
  | 'resetLinkCreated'
  | 'inviteCreated'
  | 'inviteRevoked'
  | 'signupChanged';

export interface AuditEvent {
  id: number;
  at: string;
  action: AuditAction;
  actor: string | null;
  target: string | null;
  detail: string;
  address: string;
}

const KEEP_DAYS = 90;
const PAGE = 50;

export function record(db: Database, action: AuditAction, { actorId = null, targetId = null, detail = '', address = '' }: { actorId?: string | null; targetId?: string | null; detail?: string; address?: string }, now = new Date()): void {
  db.prepare('INSERT INTO audit_events (at, action, actor_id, target_id, detail, address) VALUES (?, ?, ?, ?, ?, ?)').run(now.toISOString(), action, actorId, targetId, detail, address);
  db.prepare('DELETE FROM audit_events WHERE at < ?').run(new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString());
}

const SELECT = `SELECT audit_events.id, at, action, actor.username AS actor, target.username AS target, detail, address
  FROM audit_events
  LEFT JOIN users AS actor ON actor.id = actor_id
  LEFT JOIN users AS target ON target.id = target_id`;

export function listEvents(db: Database, before: number): { events: AuditEvent[]; more: boolean } {
  const rows = db.prepare(`${SELECT} WHERE audit_events.id < ? ORDER BY audit_events.id DESC LIMIT ?`).all(before, PAGE + 1) as unknown as AuditEvent[];
  return { events: rows.slice(0, PAGE), more: rows.length > PAGE };
}

export function listOwnEvents(db: Database, userId: string): AuditEvent[] {
  return db.prepare(`${SELECT} WHERE actor_id = ? OR target_id = ? ORDER BY audit_events.id DESC LIMIT 15`).all(userId, userId) as unknown as AuditEvent[];
}
