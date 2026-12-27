import { api } from './http';

export interface Limits {
  projects: number;
  versions: number;
  blocks: number;
  storageBytes: number;
}

export interface Plan {
  id: string;
  name: string;
  isDefault: boolean;
  limits: Limits;
}

export interface CurrentPlan {
  plan: Plan | null;
  expiresAt: string | null;
  limits: Limits;
  usage: { projects: number; blocks: number; storageBytes: number };
}

export interface Device {
  id: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

export const AUDIT_ACTIONS = [
  'setup',
  'signup',
  'login',
  'loginFailed',
  'passwordChanged',
  'passwordReset',
  'twoFactorOn',
  'twoFactorOff',
  'sessionRevoked',
  'dataExported',
  'accountDeleted',
  'planRequested',
  'planAssigned',
  'planDeclined',
  'planEdited',
  'roleChanged',
  'suspended',
  'restored',
  'resetLinkCreated',
  'inviteCreated',
  'inviteRevoked',
  'signupChanged',
] as const;

export interface AuditEvent {
  id: number;
  at: string;
  action: (typeof AUDIT_ACTIONS)[number];
  actor: string | null;
  target: string | null;
  detail: string;
  address: string;
}

export interface Account extends CurrentPlan {
  plans: Plan[];
  request: { id: string; planId: string; note: string; createdAt: string } | null;
  twoFactor: boolean;
  recoveryCodesLeft: number;
  devices: Device[];
  events: AuditEvent[];
}

export interface Identity {
  password: string;
  code?: string;
}

const post = <T>(path: string, body?: unknown) => api<T>(`/api/account/${path}`, { method: 'POST', body });

export const fetchAccount = () => api<Account>('/api/account');
export const exportAccount = () => api<unknown>('/api/account/export');
export const deleteAccount = (identity: Identity) => post('delete', identity);
export const requestPlan = (planId: string, note: string) => post('plan-request', { planId, note });
export const cancelPlanRequest = () => api('/api/account/plan-request', { method: 'DELETE' });
export const signOutDevice = (id: string) => api(`/api/account/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const signOutOtherDevices = () => post('devices/sign-out-others');
export const startTwoFactor = (identity: Identity) => post<{ secret: string; uri: string }>('two-factor/start', identity);
export const enableTwoFactor = async (code: string) => (await post<{ recoveryCodes: string[] }>('two-factor/enable', { code })).recoveryCodes;
export const disableTwoFactor = (identity: Identity) => post('two-factor/disable', identity);
