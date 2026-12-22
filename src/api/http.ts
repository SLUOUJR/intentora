export type ApiErrorCode = 'unauthorized' | 'invalidLogin' | 'invalidCredentials' | 'alreadySetUp' | 'rateLimited' | 'invalidProject' | 'notFound' | 'tooLarge' | 'tooManyProjects' | 'tooManyBlocks' | 'network' | 'server';

const KNOWN: readonly string[] = ['unauthorized', 'invalidLogin', 'invalidCredentials', 'alreadySetUp', 'rateLimited', 'invalidProject', 'notFound', 'tooLarge', 'tooManyProjects', 'tooManyBlocks'];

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
    const code = typeof payload?.error === 'string' && KNOWN.includes(payload.error) ? (payload.error as ApiErrorCode) : 'server';
    throw new ApiError(code, response.status);
  }
  return payload as T;
}
