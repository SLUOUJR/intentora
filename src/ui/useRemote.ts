import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../api/auth';
import { ApiError } from '../api/http';
import type { MessageKey } from '../i18n';
import { errorKey } from './auth/errors';

export interface Remote<T> {
  value: T | null;
  error: MessageKey | null;
  busy: boolean;
  reload: () => Promise<void>;
  // Runs a change, then reloads. Resolves to false when the change failed.
  run: (action: () => Promise<unknown>) => Promise<boolean>;
}

// Loads something from the server and keeps it fresh after each change. `load` must be stable.
export function useRemote<T>(load: () => Promise<T>): Remote<T> {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = useCallback((failure: unknown) => {
    if (!(failure instanceof ApiError)) throw failure;
    if (failure.code === 'unauthorized') useAuth.getState().expire();
    else setError(errorKey(failure));
  }, []);

  const reload = useCallback(async () => {
    try {
      setValue(await load());
    } catch (failure) {
      fail(failure);
    }
  }, [load, fail]);

  useEffect(() => {
    let active = true;
    load().then(
      (loaded) => {
        if (active) setValue(loaded);
      },
      (failure: unknown) => {
        if (active) fail(failure);
      },
    );
    return () => {
      active = false;
    };
  }, [load, fail]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
      return true;
    } catch (failure) {
      fail(failure);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { value, error, busy, reload, run };
}
