import { useEffect, useRef, useState } from 'react';
import type { MessageKey } from '../i18n';
import { AiError } from './client';

export type AiTaskState = { status: 'idle' } | { status: 'running' } | { status: 'error'; message: MessageKey };

// Runs one AI request at a time per component and cancels it on unmount, so a
// closed dialog never applies a late result.
export function useAiTask() {
  const [state, setState] = useState<AiTaskState>({ status: 'idle' });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = async <T,>(task: (signal: AbortSignal) => Promise<T>): Promise<T | null> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ status: 'running' });
    try {
      const result = await task(controller.signal);
      if (controller.signal.aborted) return null;
      setState({ status: 'idle' });
      return result;
    } catch (error) {
      if (controller.signal.aborted) {
        setState({ status: 'idle' });
        return null;
      }
      const kind = error instanceof AiError ? error.kind : 'badResponse';
      setState({ status: 'error', message: `aiError.${kind}` });
      return null;
    }
  };

  const cancel = () => {
    controllerRef.current?.abort();
    setState({ status: 'idle' });
  };

  return { state, run, cancel, running: state.status === 'running' };
}
