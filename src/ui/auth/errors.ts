import { ApiError } from '../../api/http';
import type { MessageKey } from '../../i18n';

export function errorKey(error: unknown): MessageKey {
  const code = error instanceof ApiError ? error.code : 'server';
  if (code === 'invalidLogin' || code === 'invalidCredentials' || code === 'rateLimited' || code === 'alreadySetUp' || code === 'network') return `auth.error.${code}`;
  return 'auth.error.server';
}
