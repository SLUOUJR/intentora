import type { AuditEvent, CurrentPlan, Plan } from './account';
import type { SignupMode, User } from './auth';
import { api } from './http';

export interface Member extends User, CurrentPlan {
  status: 'active' | 'suspended';
  createdAt: string;
  lastSeenAt: string | null;
  twoFactor: boolean;
}

export type Release = { status: 'source' } | { status: 'intact'; version: string } | { status: 'changed'; version: string; files: string[] };

export interface Overview {
  totals: { members: number; activeThisWeek: number; projects: number; storageBytes: number };
  signup: SignupMode;
  plans: Plan[];
  requests: { id: string; userId: string; username: string; planId: string; note: string; createdAt: string }[];
  invites: { id: string; planId: string | null; createdAt: string; expiresAt: string }[];
  release: Release;
}

const send = <T>(method: string, path: string, body?: unknown) => api<T>(`/api/admin/${path}`, { method, body });
const memberPath = (id: string) => `members/${encodeURIComponent(id)}`;

export const fetchOverview = () => api<Overview>('/api/admin/overview');
export const fetchMembers = (search: string, offset: number) => api<{ members: Member[]; total: number }>(`/api/admin/members?${new URLSearchParams({ search, offset: String(offset) }).toString()}`);
export const fetchActivity = (before: number | null) => api<{ events: AuditEvent[]; more: boolean }>(`/api/admin/activity${before === null ? '' : `?before=${before}`}`);

export const setSignup = (signup: SignupMode) => send('PUT', 'signup', { signup });
export const savePlan = ({ id, ...plan }: Plan) => send('PUT', `plans/${encodeURIComponent(id)}`, plan);
export const createInvite = async (planId: string | null) => (await send<{ token: string }>('POST', 'invites', { planId })).token;
export const revokeInvite = (id: string) => send('DELETE', `invites/${encodeURIComponent(id)}`);
export const approveRequest = (id: string, expiresAt: string | null) => send('POST', `requests/${encodeURIComponent(id)}`, { decision: 'approve', expiresAt });
export const declineRequest = (id: string) => send('POST', `requests/${encodeURIComponent(id)}`, { decision: 'decline' });

export const updateMember = (id: string, change: { role?: 'admin' | 'member'; status?: 'active' | 'suspended' }) => send('PATCH', memberPath(id), change);
export const assignPlan = (id: string, planId: string, expiresAt: string | null) => send('PUT', `${memberPath(id)}/plan`, { planId, expiresAt });
export const createResetLink = async (id: string) => (await send<{ token: string }>('POST', `${memberPath(id)}/reset-link`)).token;
export const deleteMember = (id: string) => send('DELETE', memberPath(id));
