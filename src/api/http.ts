const SERVER_CODES = [
  'unauthorized',
  'invalidLogin',
  'invalidCredentials',
  'weakPassword',
  'codeRequired',
  'invalidCode',
  'suspended',
  'signupClosed',
  'usernameTaken',
  'linkExpired',
  'setupCode',
  'alreadySetUp',
  'rateLimited',
  'busy',
  'forbidden',
  'invalidProject',
  'invalidPlan',
  'notFound',
  'tooLarge',
  'tooManyProjects',
  'tooManyBlocks',
  'tooManyInvites',
  'storageFull',
] as const;

export type ApiErrorCode = (typeof SERVER_CODES)[number] | 'network' | 'server';

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: number,
  ) {
    super(code);
  }
}

// Every call carries the same-site header the server requires for writes.
export async function api<T>(path: string, { method = 'GET', body, signal, keepalive }: { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      keepalive,
      credentials: 'same-origin',
      headers: { 'x-intentora': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError('network', 0);
  }
  const payload = (await response.json().catch(() => null)) as { error?: unknown } | null;
  if (!response.ok) {
    throw new ApiError(SERVER_CODES.find((code) => code === payload?.error) ?? 'server', response.status);
  }
  return payload as T;
}
