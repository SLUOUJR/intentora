import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../api/http';
import { createVersion, deleteVersion, fetchVersion, listVersions, type VersionSummary } from '../../api/library';
import { formatRelativeTime, useLocaleStore, useT, type MessageKey } from '../../i18n';
import type { Project } from '../../model/schema';
import { downloadText, fileSlug } from '../../persistence/projectFile';
import { PROMPT_TARGETS, TARGET_PROFILES } from '../../prompt/targets';
import { useSettings } from '../../settings/store';
import { useEditor } from '../../store/projectStore';
import { compareProjects, countChanges, generateChangePrompt } from '../../studio/changes';
import { limitKey } from '../auth/errors';
import { copyText } from '../clipboard';
import { Button, Segmented, TextInput } from '../controls';
import { icons } from '../icons';
import { ModalFooter } from '../Modal';

const COPIED_FEEDBACK_MS = 1600;

export function VersionsTab({ onDone }: { onDone: () => void }) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const project = useEditor((state) => state.project);
  const preferences = useSettings((state) => state.settings.prompt);
  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [base, setBase] = useState<{ id: string; project: Project } | null>(null);
  const [target, setTarget] = useState(preferences.target);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const projectId = project.id;

  useEffect(() => {
    const controller = new AbortController();
    listVersions(projectId, controller.signal).then(
      (list) => {
        setVersions(list);
        setSelectedId((current) => current ?? list[0]?.id ?? null);
      },
      () => {
        if (!controller.signal.aborted) setError('versions.loadFailed');
      },
    );
    return () => controller.abort();
  }, [projectId]);

  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    fetchVersion(projectId, selectedId, controller.signal).then(
      (loaded) => setBase({ id: selectedId, project: loaded }),
      () => {
        if (!controller.signal.aborted) setError('versions.loadFailed');
      },
    );
    return () => controller.abort();
  }, [projectId, selectedId]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const before = base && base.id === selectedId ? base.project : null;
  const changeCount = useMemo(() => (before ? countChanges(compareProjects(before, project)) : 0), [before, project]);
  const prompt = useMemo(() => (before ? generateChangePrompt(before, project, target, preferences.houseRules) : ''), [before, project, target, preferences.houseRules]);

  const attempt = async (action: () => Promise<void>) => {
    try {
      await action();
      setError(null);
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure;
      setError(limitKey(failure) ?? 'projects.actionFailed');
    }
  };

  const save = () =>
    attempt(async () => {
      const version = await createVersion(project, name.trim(), 'manual');
      setVersions(await listVersions(projectId));
      setSelectedId(version.id);
      setName('');
    });

  const remove = (id: string) =>
    attempt(async () => {
      await deleteVersion(projectId, id);
      const remaining = (versions ?? []).filter((version) => version.id !== id);
      setVersions(remaining);
      if (selectedId === id) setSelectedId(remaining[0]?.id ?? null);
    });

  // Undo history is lost on reload, so the current design is kept as a version first.
  const restore = (version: Project) =>
    attempt(async () => {
      await createVersion(project, t('versions.beforeRestore'), 'manual');
      const editor = useEditor.getState();
      editor.mutate((draft) => void Object.assign(draft, structuredClone(version), { id: projectId }));
      const { pages } = useEditor.getState().project;
      if (!pages.some((page) => page.id === editor.activePageId) && pages[0]) editor.setActivePage(pages[0].id);
      else editor.select([]);
      onDone();
    });

  return (
    <>
      <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-y-auto">
        <div className="flex flex-col gap-4 border-ink-800 p-4 max-lg:border-b lg:w-72 lg:overflow-y-auto lg:border-e">
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim()) void save();
            }}
          >
            <TextInput label={t('versions.name')} value={name} maxLength={120} placeholder={t('versions.namePlaceholder')} onChange={setName} />
            <Button type="submit" variant="outline" disabled={!name.trim()} testId="save-version">
              {icons.plus}
              {t('versions.save')}
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {t(error)}
            </p>
          )}
          <ul className="flex flex-col gap-1" data-testid="version-list">
            {versions?.map((version) => (
              <li key={version.id} className={`flex items-center rounded-lg ${selectedId === version.id ? 'lit' : 'hover:bg-ink-850'}`}>
                <button type="button" aria-pressed={selectedId === version.id} onClick={() => setSelectedId(version.id)} className="min-w-0 flex-1 px-3 py-2 text-start">
                  <span className="block truncate text-sm" dir="auto">
                    {version.name}
                  </span>
                  <span className="text-xs text-ink-500">
                    {t(`versions.${version.kind}`)} · {formatRelativeTime(locale, new Date(version.createdAt))}
                  </span>
                </button>
                <button type="button" onClick={() => void remove(version.id)} aria-label={t('versions.delete', { name: version.name })} title={t('versions.delete', { name: version.name })} className="grid size-9 shrink-0 place-items-center text-ink-500 hover:text-red-400">
                  {icons.trash}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {versions?.length === 0 ? (
            <p className="m-auto max-w-sm p-6 text-center text-sm leading-relaxed text-ink-400">{t('versions.empty')}</p>
          ) : before && changeCount === 0 ? (
            <p className="m-auto max-w-sm p-6 text-center text-sm text-ink-400" data-testid="no-changes">
              {t('versions.noChanges')}
            </p>
          ) : (
            before && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 px-4 py-3">
                  <Segmented label={t('prompt.target')} value={target} options={PROMPT_TARGETS.map((value) => ({ value, label: TARGET_PROFILES[value].label }))} onChange={setTarget} testIdPrefix="change-target" />
                  <span className="text-xs text-ink-400" data-testid="change-count">
                    {t('versions.changes', { n: changeCount })}
                  </span>
                </div>
                <pre dir="ltr" className="min-h-40 flex-1 overflow-auto bg-black/25 px-5 py-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink-200" data-testid="change-prompt">
                  {prompt}
                </pre>
              </>
            )
          )}
        </div>
      </div>
      <ModalFooter>
        <Button variant="ghost" disabled={!before || changeCount === 0} onClick={() => before && void restore(before)} testId="restore-version">
          {icons.undo}
          {t('versions.restore')}
        </Button>
        <Button variant="outline" disabled={changeCount === 0} onClick={() => downloadText(`${fileSlug(project.name)}-changes-${target}.md`, prompt, 'text/markdown')}>
          {icons.download}
          {t('prompt.download')}
        </Button>
        <Button variant="primary" disabled={changeCount === 0} onClick={() => void copyText(prompt).then(setCopied)} testId="copy-changes">
          {copied ? icons.check : icons.copy}
          {copied ? t('prompt.copied') : t('versions.copy')}
        </Button>
      </ModalFooter>
    </>
  );
}
