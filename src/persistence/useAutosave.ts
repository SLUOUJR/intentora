import { useLayoutEffect, useState } from 'react';
import { useAuth } from '../api/auth';
import { ApiError } from '../api/http';
import { saveRemoteProject } from '../api/projects';
import { useEditor } from '../store/projectStore';

const SAVE_DELAY_MS = 600;
const RETRY_MS = 4000;

// `full` means the plan's storage is used up, which waiting does not fix.
export type SaveStatus = 'saved' | 'saving' | 'error' | 'full';

// Saves the open project to the server shortly after each change, retries while
// the server is unreachable, and saves once more when the editor closes.
export function useAutosave(enabled: boolean): SaveStatus {
  const [status, setStatus] = useState<SaveStatus>('saved');

  // Listens before the editor is painted, so the very first edit is saved too.
  useLayoutEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // An object, not locals: changes made while a save is in flight must be seen after it returns.
    const pending = { dirty: false, inFlight: false };
    const changedSinceSend = () => pending.dirty;

    const flush = async () => {
      if (pending.inFlight || !pending.dirty) return;
      pending.inFlight = true;
      pending.dirty = false;
      try {
        await saveRemoteProject(useEditor.getState().project);
        if (!changedSinceSend()) setStatus('saved');
      } catch (error) {
        pending.dirty = true;
        if (error instanceof ApiError && error.code === 'unauthorized') {
          useAuth.getState().expire();
          return;
        }
        if (error instanceof ApiError && error.code === 'storageFull') {
          setStatus('full');
          return;
        }
        console.error('Autosave failed', error);
        setStatus('error');
        clearTimeout(timer);
        timer = setTimeout(() => void flush(), RETRY_MS);
      } finally {
        pending.inFlight = false;
      }
      if (pending.dirty) schedule();
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
    };

    const unsubscribe = useEditor.subscribe((state, previous) => {
      if (state.project === previous.project) return;
      pending.dirty = true;
      setStatus('saving');
      schedule();
    });
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', onHide);
      void flush();
    };
  }, [enabled]);

  return status;
}
