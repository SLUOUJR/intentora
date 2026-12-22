import { useState } from 'react';
import { complete, listModels } from '../ai/client';
import { PROVIDERS, PROVIDER_IDS, validateBaseUrl, type ProviderId } from '../ai/providers';
import { useAiSettings, type AiSettings } from '../ai/settings';
import { useAiTask } from '../ai/useAiTask';
import { useT } from '../i18n';
import { Button, SelectInput, TextInput } from './controls';
import { icons } from './icons';
import { Modal, ModalHeader } from './Modal';

export function AiSettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const saved = useAiSettings((state) => state.settings);
  const save = useAiSettings((state) => state.save);
  const [draft, setDraft] = useState<AiSettings>(saved);
  const [models, setModels] = useState<string[]>([]);
  const [tested, setTested] = useState(false);
  const modelsTask = useAiTask();
  const testTask = useAiTask();

  const preset = PROVIDERS[draft.providerId];
  const baseUrlValid = Boolean(validateBaseUrl(draft.baseUrl));
  const update = (patch: Partial<AiSettings>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setTested(false);
  };

  const changeProvider = (providerId: ProviderId) => {
    update({ providerId, baseUrl: PROVIDERS[providerId].baseUrl, model: '' });
    setModels([]);
  };

  const loadModels = async () => {
    const found = await modelsTask.run((signal) => listModels(draft, signal));
    if (found) setModels(found);
  };

  const testConnection = async () => {
    const reply = await testTask.run((signal) => complete(draft, { system: 'Reply with the single word OK.', user: 'Ping', maxTokens: 16, signal }));
    setTested(Boolean(reply));
  };

  const taskError = testTask.state.status === 'error' ? testTask.state.message : modelsTask.state.status === 'error' ? modelsTask.state.message : null;

  return (
    <Modal labelledBy="ai-title" onClose={onClose} className="w-[min(560px,94vw)]" testId="ai-dialog">
      <form
        method="dialog"
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          save(draft);
          onClose();
        }}
      >
        <ModalHeader id="ai-title" title={t('ai.title')} description={t('ai.intro')} icon={icons.sparkle} onClose={onClose} />

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 md:max-h-[65vh]">
          <SelectInput
            label={t('ai.provider')}
            value={draft.providerId}
            options={PROVIDER_IDS.map((id) => ({ value: id, label: PROVIDERS[id].label }))}
            onChange={changeProvider}
          />
          <div className="flex flex-col gap-1.5">
            <TextInput label={t('ai.baseUrl')} value={draft.baseUrl} dir="ltr" maxLength={500} placeholder="https://…/v1" onChange={(baseUrl) => update({ baseUrl })} />
            {draft.baseUrl && !baseUrlValid && <p className="text-xs text-red-400">{t('ai.baseUrlInvalid')}</p>}
          </div>
          <label className="flex flex-col gap-1.5 text-xs text-ink-300">
            {preset.requiresKey ? t('ai.apiKey') : t('ai.apiKeyOptional')}
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              dir="ltr"
              className="w-full rounded-md border border-ink-700 bg-ink-900 px-2.5 py-1.5 font-mono text-sm text-ink-100 hover:border-ink-600 focus:border-ink-400 focus:outline-none"
              value={draft.apiKey}
              maxLength={500}
              onChange={(event) => update({ apiKey: event.target.value })}
              data-testid="ai-key"
            />
          </label>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <TextInput
                label={t('ai.model')}
                value={draft.model}
                dir="ltr"
                placeholder={t('ai.modelPlaceholder', { hint: preset.modelHint })}
                list="ai-models"
                onChange={(model) => update({ model })}
              />
              <datalist id="ai-models">
                {models.map((model) => (
                  <option key={model} value={model} />
                ))}
              </datalist>
            </div>
            <Button variant="outline" onClick={() => void loadModels()} disabled={!baseUrlValid || modelsTask.running}>
              {modelsTask.running ? t('ai.loadingModels') : t('ai.loadModels')}
            </Button>
          </div>
          {models.length > 0 && <p className="-mt-2 text-xs text-ink-400">{t('ai.modelsLoaded', { n: models.length })}</p>}

          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-200">
            <input type="checkbox" className="size-4 accent-signal" checked={draft.rememberKey} onChange={(event) => update({ rememberKey: event.target.checked })} />
            {t('ai.rememberKey')}
          </label>
          <p className="rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-xs leading-relaxed text-ink-300">
            {draft.rememberKey ? t('ai.privacyLocal') : t('ai.privacySession')}
          </p>
          {'keyUrl' in preset && (
            <p className="text-xs leading-relaxed text-ink-400">
              {t('ai.keyWhere')}{' '}
              <a href={preset.keyUrl} target="_blank" rel="noopener noreferrer" className="text-signal underline-offset-2 hover:underline" dir="ltr">
                {new URL(preset.keyUrl).host}
              </a>
            </p>
          )}

          <div aria-live="polite" className="min-h-5 text-sm">
            {taskError && <p className="text-red-400">{t(taskError)}</p>}
            {!taskError && tested && <p className="text-emerald-400">{t('ai.testOk')}</p>}
          </div>
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-ink-800 px-5 py-3">
          <Button variant="outline" onClick={() => void testConnection()} disabled={testTask.running} testId="ai-test">
            {testTask.running ? t('ai.testing') : t('ai.test')}
          </Button>
          {saved.apiKey && (
            <Button
              onClick={() => {
                update({ apiKey: '' });
                useAiSettings.getState().forgetKey();
              }}
            >
              {t('ai.forgetKey')}
            </Button>
          )}
          <span className="me-auto" />
          <Button onClick={onClose}>{t('ai.cancel')}</Button>
          <Button variant="primary" type="submit" testId="ai-save">
            {t('ai.save')}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
