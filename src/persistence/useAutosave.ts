import { useEffect, useState } from 'react';
import { useEditor } from '../store/projectStore';
import { saveCurrentProject } from './db';

const SAVE_DELAY_MS = 400;

export type SaveStatus = 'saved' | 'saving' | 'error';

export function useAutosave(enabled: boolean): SaveStatus {
  const [status, setStatus] = useState<SaveStatus>('saved');

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useEditor.subscribe((state, previous) => {
      if (state.project === previous.project) return;
      setStatus('saving');
      clearTimeout(timer);
      timer = setTimeout(() => {
        saveCurrentProject(useEditor.getState().project)
          .then(() => setStatus('saved'))
          .catch((error: unknown) => {
            console.error('Autosave failed', error);
            setStatus('error');
          });
      }, SAVE_DELAY_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [enabled]);

  return status;
}
