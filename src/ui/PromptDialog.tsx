import { useEffect, useMemo, useState } from 'react';
import { isConfigured, useAiSettings } from '../ai/settings';
import { refinePrompt } from '../ai/tasks';
import { useAiTask } from '../ai/useAiTask';
import { createVersion } from '../api/library';
import { useT } from '../i18n';
import { downloadText, fileSlug } from '../persistence/projectFile';
import { countElements, generatePrompt } from '../prompt/generate';
import { PROMPT_TARGETS, TARGET_PROFILES, type PromptTarget } from '../prompt/targets';
import { useSettings } from '../settings/store';
import { useEditor } from '../store/projectStore';
import { useUi } from '../store/uiStore';
import { copyText } from './clipboard';
import { Button } from './controls';
import { icons } from './icons';
import { Modal, ModalFooter, ModalHeader } from './Modal';

const COPIED_FEEDBACK_MS = 1600;
// Rough English average; good enough to warn about context limits.
const CHARS_PER_TOKEN = 4;

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  testIdPrefix,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  testIdPrefix?: string;
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-ink-700 p-0.5" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          data-testid={testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors ${value === option.value ? 'bg-ink-100 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PromptDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const aiReady = useAiSettings((state) => isConfigured(state.settings));
  const openAiSetup = useUi((state) => state.openAiSetup);
  const preferences = useSettings((state) => state.settings.prompt);
  const openStudio = useUi((state) => state.openStudio);
  const [target, setTarget] = useState<PromptTarget>(preferences.target);
  const [scope, setScope] = useState<'all' | 'page'>(preferences.scope);
  const [copied, setCopied] = useState(false);
  const [refined, setRefined] = useState<{ source: string; text: string } | null>(null);
  const [view, setView] = useState<'original' | 'refined'>('original');
  const refineTask = useAiTask();

  const pageIds = useMemo(() => (scope === 'all' ? project.pages.map((page) => page.id) : [activePageId]), [scope, project.pages, activePageId]);
  const prompt = useMemo(() => generatePrompt(project, { target, pageIds, preferences }), [project, target, pageIds, preferences]);
  // A refinement belongs to the exact prompt it was made from.
  const refinedText = refined?.source === prompt ? refined.text : null;
  const shown = view === 'refined' && refinedText ? refinedText : prompt;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    const done = await copyText(shown);
    setCopied(done);
    // Only a full prompt marks what the builder has: after a single page, the
    // change prompt would treat every other page as already built.
    if (done && scope === 'all' && preferences.saveVersionOnCopy) {
      createVersion(project, t('versions.promptName', { target: TARGET_PROFILES[target].label }), 'prompt').catch((error: unknown) => console.error('Version not saved', error));
    }
  };

  const refine = async () => {
    if (!aiReady) {
      openAiSetup();
      return;
    }
    const source = prompt;
    const text = await refineTask.run((signal) => refinePrompt(useAiSettings.getState().settings, source, target, signal));
    if (text) {
      setRefined({ source, text });
      setView('refined');
    }
  };

  const fileName = `${fileSlug(project.name)}-${target}${view === 'refined' && refinedText ? '-refined' : ''}.md`;

  return (
    <Modal labelledBy="prompt-title" onClose={onClose} className="h-[min(860px,92vh)] w-[min(1080px,94vw)]" testId="prompt-dialog">
      <ModalHeader id="prompt-title" title={t('prompt.title')} icon={icons.sparkle} onClose={onClose}>
        <Segmented
          label={t('prompt.target')}
          value={target}
          options={PROMPT_TARGETS.map((value) => ({ value, label: TARGET_PROFILES[value].label }))}
          onChange={setTarget}
          testIdPrefix="target"
        />
        <Segmented
          label={t('prompt.scope')}
          value={scope}
          options={[
            { value: 'all', label: t('prompt.scopeAll') },
            { value: 'page', label: t('prompt.scopePage') },
          ]}
          onChange={setScope}
        />
        <span className="ms-auto">
          <Button onClick={() => openStudio('versions')} testId="open-changes">
            {icons.replay}
            {t('versions.fromPrompt')}
          </Button>
        </span>
      </ModalHeader>

      {refinedText && (
        <div className="flex items-center gap-3 border-b border-ink-800 bg-ink-850 px-5 py-2">
          <Segmented
            label={t('prompt.refine')}
            value={view}
            options={[
              { value: 'original', label: t('prompt.viewOriginal') },
              { value: 'refined', label: t('prompt.viewRefined') },
            ]}
            onChange={setView}
            testIdPrefix="view"
          />
        </div>
      )}

      <pre dir="ltr" className="min-h-0 flex-1 overflow-auto bg-ink-950 px-6 py-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink-200" data-testid="prompt-output">
        {shown}
      </pre>

      <ModalFooter
        status={
          refineTask.state.status === 'error' ? (
            <span className="text-red-400">{t(refineTask.state.message)}</span>
          ) : refineTask.running ? (
            t('prompt.refining')
          ) : (
            <span className="tabular-nums">
              {t('prompt.stats', { pages: pageIds.length, elements: countElements(project, pageIds), chars: shown.length })}
              {' · '}
              {t('prompt.tokens', { n: Math.ceil(shown.length / CHARS_PER_TOKEN) })}
            </span>
          )
        }
      >
        {refineTask.running ? (
          <Button onClick={refineTask.cancel}>{t('prompt.cancel')}</Button>
        ) : (
          <Button variant="outline" onClick={() => void refine()} testId="refine">
            {icons.sparkle}
            {aiReady ? t('prompt.refine') : t('ai.setUp')}
          </Button>
        )}
        <Button variant="outline" onClick={() => downloadText(fileName, shown, 'text/markdown')}>
          {icons.download}
          {t('prompt.download')}
        </Button>
        <Button variant="primary" onClick={() => void copy()} testId="copy-prompt">
          {copied ? icons.check : icons.copy}
          {copied ? t('prompt.copied') : t('prompt.copy')}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
