import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import { downloadText, fileSlug } from '../persistence/projectFile';
import { countElements, generatePrompt } from '../prompt/generate';
import { PROMPT_TARGETS, TARGET_PROFILES, type PromptTarget } from '../prompt/targets';
import { useEditor } from '../store/projectStore';
import { Button } from './controls';
import { icons } from './icons';

const COPIED_FEEDBACK_MS = 1600;

export function PromptDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const [target, setTarget] = useState<PromptTarget>('claudeCode');
  const [scope, setScope] = useState<'all' | 'page'>('all');
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const pageIds = scope === 'all' ? project.pages.map((page) => page.id) : [activePageId];
  const pageKey = pageIds.join();
  const prompt = useMemo(() => generatePrompt(project, { target, pageIds }), [project, target, pageKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch (error) {
      console.error('Clipboard write failed', error);
    }
  };

  const fileName = `${fileSlug(project.name)}-${target}.md`;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
      aria-labelledby="prompt-title"
      className="m-auto flex h-[min(860px,92vh)] w-[min(1040px,94vw)] flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-0 text-ink-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      data-testid="prompt-dialog"
    >
      <header className="flex flex-wrap items-center gap-4 border-b border-ink-800 px-5 py-4">
        <h2 id="prompt-title" className="me-auto flex items-center gap-2 text-base font-semibold">
          <span className="text-signal">{icons.sparkle}</span>
          {t('prompt.title')}
        </h2>
        <div className="flex items-center gap-1 rounded-lg border border-ink-700 p-0.5" role="radiogroup" aria-label={t('prompt.target')}>
          {PROMPT_TARGETS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              role="radio"
              aria-checked={target === candidate}
              data-testid={`target-${candidate}`}
              onClick={() => setTarget(candidate)}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${target === candidate ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
            >
              {TARGET_PROFILES[candidate].label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-ink-700 p-0.5" role="radiogroup" aria-label={t('prompt.scope')}>
          {(['all', 'page'] as const).map((candidate) => (
            <button
              key={candidate}
              type="button"
              role="radio"
              aria-checked={scope === candidate}
              onClick={() => setScope(candidate)}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${scope === candidate ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
            >
              {t(candidate === 'all' ? 'prompt.scopeAll' : 'prompt.scopePage')}
            </button>
          ))}
        </div>
      </header>

      <pre dir="ltr" className="min-h-0 flex-1 overflow-auto bg-ink-950 px-6 py-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink-200" data-testid="prompt-output">
        {prompt}
      </pre>

      <footer className="flex flex-wrap items-center gap-2 border-t border-ink-800 px-5 py-3">
        <p className="me-auto text-xs text-ink-400 tabular-nums">
          {t('prompt.stats', { pages: pageIds.length, elements: countElements(project, pageIds), chars: prompt.length.toLocaleString() })}
        </p>
        <Button onClick={onClose}>{t('prompt.close')}</Button>
        <Button variant="outline" onClick={() => downloadText(fileName, prompt, 'text/markdown')}>
          {icons.download}
          {t('prompt.download')}
        </Button>
        <Button variant="primary" onClick={copy} testId="copy-prompt">
          {copied ? icons.check : icons.copy}
          {copied ? t('prompt.copied') : t('prompt.copy')}
        </Button>
      </footer>
    </dialog>
  );
}
