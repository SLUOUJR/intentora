import { ApiError, type ApiErrorCode } from '../../api/http';
import type { MessageKey } from '../../i18n';

const MESSAGES: Partial<Record<ApiErrorCode, MessageKey>> = {
  invalidLogin: 'auth.error.invalidLogin',
  invalidCredentials: 'auth.error.invalidCredentials',
  weakPassword: 'auth.error.weakPassword',
  codeRequired: 'auth.error.codeRequired',
  invalidCode: 'auth.error.invalidCode',
  suspended: 'auth.error.suspended',
  signupClosed: 'auth.error.signupClosed',
  usernameTaken: 'auth.error.usernameTaken',
  linkExpired: 'auth.error.linkExpired',
  setupCode: 'auth.error.setupCode',
  alreadySetUp: 'auth.error.alreadySetUp',
  rateLimited: 'auth.error.rateLimited',
  busy: 'auth.error.busy',
  network: 'auth.error.network',
  forbidden: 'admin.error.forbidden',
  invalidPlan: 'admin.error.invalidPlan',
  tooManyInvites: 'admin.error.tooManyInvites',
  tooManyProjects: 'limit.projects',
  tooManyBlocks: 'limit.blocks',
  storageFull: 'limit.storage',
};

export function errorKey(error: unknown): MessageKey {
  return (error instanceof ApiError && MESSAGES[error.code]) || 'auth.error.server';
}

// For screens whose own wording fits better unless the plan is what stopped the action.
export function limitKey(error: unknown): MessageKey | null {
  const key = errorKey(error);
  return key.startsWith('limit.') ? key : null;
}
