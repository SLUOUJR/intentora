import { useState, type ReactNode } from 'react';
import { COMMANDS, commandForShortcut, shortcutFor, type Command } from '../../commands/commands';
import { shortcutLabel, shortcutOf } from '../../commands/shortcuts';
import { LOCALES, useLocaleStore, useT, type Locale, type MessageKey } from '../../i18n';
import { SITE_DIRECTIONS } from '../../model/schema';
import { downloadText } from '../../persistence/projectFile';
import { PROMPT_TARGETS, TARGET_PROFILES } from '../../prompt/targets';
import { defaultSettings, GRID_STYLES, MOTION_LEVELS, settingsSchema, START_VIEWPORTS, THEMES, UI_SCALES } from '../../settings/schema';
import { useSettings } from '../../settings/store';
import { useUi } from '../../store/uiStore';
import { Button, ColorInput, NumberInput, Segmented, SelectInput, TextInput } from '../controls';
import { icons } from '../icons';
import { Modal, ModalFooter, ModalHeader } from '../Modal';
import { Range, Row, Switch } from './fields';

const TABS = ['appearance', 'canvas', 'prompt', 'newProject', 'shortcuts', 'data'] as const;
type Tab = (typeof TABS)[number];

const TAB_ICON: Record<Tab, ReactNode> = {
  appearance: icons.eye,
  canvas: icons.fit,
  prompt: icons.sparkle,
  newProject: icons.file,
  shortcuts: icons.bolt,
  data: icons.database,
};

const ACCENTS = ['#86d3ff', '#7df3dc', '#b9a8ff', '#ffa6d8', '#ffb38a', '#ffe2a0'];
const THEME_SWATCH: Record<(typeof THEMES)[number], string> = {
  spectrum: 'linear-gradient(112deg, #7df3dc, #86d3ff, #b9a8ff, #ffa6d8, #ffe2a0)',
  aurora: 'linear-gradient(112deg, #8ff7c4, #6fe7dc, #8cc8ff, #b8f28e, #e9f7a3)',
  ember: 'linear-gradient(112deg, #ffd9a0, #ffb38a, #ff9fc0, #ff8f9f, #ffe08a)',
  graphite: 'linear-gradient(112deg, #dfe7ee, #c3d0dd, #cfcbe0, #e3d6de, #efe9dc)',
};
const MAX_SETTINGS_FILE_BYTES = 64 * 1024;

function Appearance() {
  const t = useT();
  const { appearance } = useSettings((state) => state.settings);
  const update = useSettings((state) => state.update);
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  return (
    <>
      <Row title={t('settings.language')}>
        <Segmented label={t('settings.language')} value={locale} options={(Object.keys(LOCALES) as Locale[]).map((value) => ({ value, label: LOCALES[value].label }))} onChange={setLocale} testIdPrefix="settings-locale" />
      </Row>
      <Row title={t('settings.theme')} hint={t('settings.themeHint')}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('settings.theme')}>
          {THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              role="radio"
              aria-checked={appearance.theme === theme}
              data-testid={`theme-${theme}`}
              onClick={() => update('appearance', { theme, accent: null })}
              className={`flex w-20 flex-col items-center gap-1.5 rounded-xl p-2 text-xs ${appearance.theme === theme ? 'lit' : 'text-ink-300 hover:text-ink-100'}`}
            >
              <span className="h-7 w-full rounded-lg" style={{ background: THEME_SWATCH[theme] }} />
              {t(`theme.${theme}`)}
            </button>
          ))}
        </div>
      </Row>
      <Row title={t('settings.accent')} hint={t('settings.accentHint')}>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENTS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={color}
              aria-pressed={appearance.accent === color}
              data-testid={`accent-${color.slice(1)}`}
              onClick={() => update('appearance', { accent: color })}
              className={`size-7 rounded-full border-2 ${appearance.accent === color ? 'border-ink-100' : 'border-transparent'}`}
              style={{ background: color }}
            />
          ))}
          <ColorInput label={t('settings.accentCustom')} value={appearance.accent} noneLabel={t('settings.themeDefault')} onChange={(accent) => update('appearance', { accent })} />
        </div>
      </Row>
      <Row title={t('settings.glassOpacity')} hint={t('settings.glassOpacityHint')}>
        <Range label={t('settings.glassOpacity')} value={appearance.glassOpacity} min={30} max={100} unit="%" onChange={(glassOpacity) => update('appearance', { glassOpacity })} testId="glass-opacity" />
      </Row>
      <Row title={t('settings.glassBlur')}>
        <Range label={t('settings.glassBlur')} value={appearance.glassBlur} min={0} max={40} unit="px" onChange={(glassBlur) => update('appearance', { glassBlur })} />
      </Row>
      <Row title={t('settings.hologram')} hint={t('settings.hologramHint')}>
        <Range label={t('settings.hologram')} value={appearance.hologram} min={0} max={100} unit="%" onChange={(hologram) => update('appearance', { hologram })} />
      </Row>
      <Row title={t('settings.scale')} hint={t('settings.scaleHint')}>
        <Segmented label={t('settings.scale')} value={appearance.scale} options={UI_SCALES.map((value) => ({ value, label: t(`scale.${value}`) }))} onChange={(scale) => update('appearance', { scale })} testIdPrefix="scale" />
      </Row>
      <Row title={t('settings.motion')} hint={t('settings.motionHint')}>
        <Segmented label={t('settings.motion')} value={appearance.motion} options={MOTION_LEVELS.map((value) => ({ value, label: t(`motionLevel.${value}`) }))} onChange={(motion) => update('appearance', { motion })} testIdPrefix="motion-level" />
      </Row>
    </>
  );
}

function CanvasSettings() {
  const t = useT();
  const { canvas } = useSettings((state) => state.settings);
  const update = useSettings((state) => state.update);
  return (
    <>
      <Row title={t('settings.grid')}>
        <Segmented label={t('settings.grid')} value={canvas.grid} options={GRID_STYLES.map((value) => ({ value, label: t(`grid.${value}`) }))} onChange={(grid) => update('canvas', { grid })} testIdPrefix="grid" />
      </Row>
      <Row title={t('settings.snap')} hint={t('settings.snapHint')}>
        <Switch label={t('settings.snap')} checked={canvas.snap} onChange={(snap) => update('canvas', { snap })} testId="snap" />
      </Row>
      <Row title={t('settings.guides')} hint={t('settings.guidesHint')}>
        <Switch label={t('settings.guides')} checked={canvas.guides} onChange={(guides) => update('canvas', { guides })} testId="guides" />
      </Row>
      <Row title={t('settings.steps')} hint={t('settings.stepsHint')}>
        <div className="grid w-72 max-w-full grid-cols-3 gap-2">
          <NumberInput label={t('settings.gridSize')} value={canvas.gridSize} min={2} max={64} onChange={(gridSize) => update('canvas', { gridSize })} />
          <NumberInput label={t('settings.nudge')} value={canvas.nudge} min={1} max={100} onChange={(nudge) => update('canvas', { nudge })} />
          <NumberInput label={t('settings.nudgeLarge')} value={canvas.nudgeLarge} min={1} max={500} onChange={(nudgeLarge) => update('canvas', { nudgeLarge })} />
        </div>
      </Row>
      <Row title={t('settings.startViewport')} hint={t('settings.startViewportHint')}>
        <Segmented label={t('settings.startViewport')} value={canvas.startViewport} options={START_VIEWPORTS.map((value) => ({ value, label: t(value === 'auto' ? 'settings.auto' : `topbar.${value}`) }))} onChange={(startViewport) => update('canvas', { startViewport })} testIdPrefix="start" />
      </Row>
    </>
  );
}

function PromptSettings() {
  const t = useT();
  const { prompt } = useSettings((state) => state.settings);
  const update = useSettings((state) => state.update);
  const sections = ['flow', 'accessibility', 'checklist'] as const;
  return (
    <>
      <Row title={t('settings.target')}>
        <Segmented label={t('settings.target')} value={prompt.target} options={PROMPT_TARGETS.map((value) => ({ value, label: TARGET_PROFILES[value].label }))} onChange={(target) => update('prompt', { target })} testIdPrefix="default-target" />
      </Row>
      <Row title={t('settings.scope')}>
        <Segmented
          label={t('settings.scope')}
          value={prompt.scope}
          options={[
            { value: 'all', label: t('prompt.scopeAll') },
            { value: 'page', label: t('prompt.scopePage') },
          ]}
          onChange={(scope) => update('prompt', { scope })}
        />
      </Row>
      <div className="border-b border-ink-800 py-4">
        <TextInput label={t('settings.houseRules')} value={prompt.houseRules} multiline maxLength={4000} placeholder={t('settings.houseRulesPlaceholder')} onChange={(houseRules) => update('prompt', { houseRules })} />
      </div>
      {sections.map((section) => (
        <Row key={section} title={t(`settings.include.${section}`)}>
          <Switch label={t(`settings.include.${section}`)} checked={prompt[section]} onChange={(checked) => update('prompt', { [section]: checked })} testId={`include-${section}`} />
        </Row>
      ))}
      <Row title={t('settings.saveVersion')} hint={t('settings.saveVersionHint')}>
        <Switch label={t('settings.saveVersion')} checked={prompt.saveVersionOnCopy} onChange={(saveVersionOnCopy) => update('prompt', { saveVersionOnCopy })} />
      </Row>
    </>
  );
}

function NewProjectSettings() {
  const t = useT();
  const { newProject } = useSettings((state) => state.settings);
  const update = useSettings((state) => state.update);
  return (
    <div className="grid gap-4 py-4 sm:grid-cols-2">
      <p className="text-sm text-ink-400 sm:col-span-2">{t('settings.newProjectHint')}</p>
      <TextInput label={t('project.siteLanguage')} value={newProject.siteLanguage} dir="ltr" maxLength={35} onChange={(siteLanguage) => update('newProject', { siteLanguage })} />
      <SelectInput label={t('project.siteDirection')} value={newProject.siteDirection} options={SITE_DIRECTIONS.map((value) => ({ value, label: t(`direction.${value}`) }))} onChange={(siteDirection) => update('newProject', { siteDirection })} />
      <TextInput label={t('project.headingFont')} value={newProject.headingFont} dir="ltr" onChange={(headingFont) => update('newProject', { headingFont })} />
      <TextInput label={t('project.bodyFont')} value={newProject.bodyFont} dir="ltr" onChange={(bodyFont) => update('newProject', { bodyFont })} />
      <NumberInput label={t('project.radius')} value={newProject.radius} min={0} max={64} onChange={(radius) => update('newProject', { radius })} />
      <SelectInput
        label={t('colors.mode')}
        value={newProject.colorMode}
        options={[
          { value: 'dark', label: t('colors.dark') },
          { value: 'light', label: t('colors.light') },
        ]}
        onChange={(colorMode) => update('newProject', { colorMode })}
      />
      <ColorInput label={t('settings.brandColor')} value={newProject.seedColor} noneLabel={t('settings.themeDefault')} onChange={(seedColor) => update('newProject', { seedColor })} />
    </div>
  );
}

function ShortcutSettings() {
  const t = useT();
  const shortcuts = useSettings((state) => state.settings.shortcuts);
  const replace = useSettings((state) => state.replace);
  const [recording, setRecording] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{ id: string; other: Command } | null>(null);

  const assign = (command: Command, shortcut: string) => {
    const { settings } = useSettings.getState();
    const others = Object.entries(settings.shortcuts).filter(([id]) => id !== command.id);
    replace({ ...settings, shortcuts: Object.fromEntries(shortcut === command.shortcut ? others : [...others, [command.id, shortcut]]) });
    setRecording(null);
    setConflict(null);
  };

  return (
    <>
      <p className="py-4 text-sm text-ink-400">{t('settings.shortcutsHint')}</p>
      <ul className="divide-y divide-ink-800">
        {COMMANDS.map((command) => {
          const current = shortcutFor(command, shortcuts);
          return (
            <li key={command.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1">{t(command.label)}</span>
              {conflict?.id === command.id && <span className="text-xs text-red-400">{t('settings.shortcutTaken', { name: t(conflict.other.label) })}</span>}
              <button
                type="button"
                dir="ltr"
                data-testid={`shortcut-${command.id}`}
                aria-label={t('settings.changeShortcut', { name: t(command.label) })}
                onClick={() => {
                  setRecording(command.id);
                  setConflict(null);
                }}
                onBlur={() => setRecording(null)}
                onKeyDown={(event) => {
                  if (recording !== command.id) return;
                  // Tab keeps moving focus, so recording never traps the keyboard.
                  if (event.key === 'Tab') return;
                  event.preventDefault();
                  event.stopPropagation();
                  const pressed = shortcutOf(event.nativeEvent);
                  if (!pressed) return;
                  if (pressed === 'esc') {
                    setRecording(null);
                    return;
                  }
                  const other = commandForShortcut(pressed, shortcuts);
                  if (other && other.id !== command.id) setConflict({ id: command.id, other });
                  else assign(command, pressed);
                }}
                className={`h-8 min-w-24 rounded-md border px-2.5 font-mono text-xs ${recording === command.id ? 'border-signal text-signal' : 'border-ink-700 text-ink-200 hover:border-ink-500'}`}
              >
                {recording === command.id ? t('settings.pressKeys') : current ? shortcutLabel(current) : '—'}
              </button>
              <button type="button" disabled={!current} onClick={() => assign(command, '')} aria-label={t('settings.clearShortcut', { name: t(command.label) })} title={t('settings.clearShortcut', { name: t(command.label) })} className="grid size-8 place-items-center text-ink-500 hover:text-ink-100 disabled:opacity-30">
                {icons.close}
              </button>
              <button type="button" disabled={current === command.shortcut} onClick={() => assign(command, command.shortcut)} aria-label={t('settings.resetShortcut', { name: t(command.label) })} title={t('settings.resetShortcut', { name: t(command.label) })} className="grid size-8 place-items-center text-ink-500 hover:text-ink-100 disabled:opacity-30">
                {icons.undo}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function DataSettings() {
  const t = useT();
  const settings = useSettings((state) => state.settings);
  const replace = useSettings((state) => state.replace);
  const openAiSetup = useUi((state) => state.openAiSetup);
  const [message, setMessage] = useState<MessageKey | null>(null);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_SETTINGS_FILE_BYTES) {
      setMessage('settings.importFailed');
      return;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      setMessage('settings.importFailed');
      return;
    }
    const parsed = settingsSchema.safeParse(raw);
    if (parsed.success) replace(parsed.data);
    setMessage(parsed.success ? 'settings.imported' : 'settings.importFailed');
  };

  return (
    <>
      <Row title={t('ai.title')} hint={t('settings.aiHint')}>
        <Button variant="outline" onClick={openAiSetup}>
          {t('settings.open')}
        </Button>
      </Row>
      <Row title={t('settings.transfer')} hint={t('settings.transferHint')}>
        <Button variant="outline" onClick={() => downloadText('intentora-settings.json', JSON.stringify(settings, null, 2), 'application/json')}>
          {t('topbar.export')}
        </Button>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-ink-600 px-3 text-sm font-medium focus-within:border-ink-400 hover:border-ink-400 hover:bg-ink-800">
          {t('topbar.import')}
          <input type="file" accept="application/json,.json" className="sr-only" data-testid="import-settings" onChange={(event) => void importFile(event.target.files?.[0])} />
        </label>
      </Row>
      <Row title={t('settings.reset')} hint={t('settings.resetHint')}>
        <Button variant="outline" testId="reset-settings" onClick={() => {
          replace(defaultSettings());
          setMessage('settings.resetDone');
        }}>
          {t('settings.reset')}
        </Button>
      </Row>
      {message && (
        <p role="status" className="py-3 text-sm text-ink-300">
          {t(message)}
        </p>
      )}
    </>
  );
}

const PANEL: Record<Tab, () => ReactNode> = {
  appearance: Appearance,
  canvas: CanvasSettings,
  prompt: PromptSettings,
  newProject: NewProjectSettings,
  shortcuts: ShortcutSettings,
  data: DataSettings,
};

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('appearance');
  const saveFailed = useSettings((state) => state.saveFailed);
  const Panel = PANEL[tab];
  return (
    <Modal labelledBy="settings-title" onClose={onClose} className="h-[min(720px,90vh)] w-[min(880px,94vw)]" testId="settings-dialog">
      <ModalHeader id="settings-title" title={t('settings.title')} description={t('settings.intro')} icon={icons.sliders} onClose={onClose} />
      <div className="flex min-h-0 flex-1 max-md:flex-col">
        <nav aria-label={t('settings.title')} className="flex shrink-0 gap-1 border-ink-800 p-3 max-md:overflow-x-auto max-md:border-b md:w-48 md:flex-col md:border-e">
          {TABS.map((value) => (
            <button
              key={value}
              type="button"
              aria-current={tab === value ? 'page' : undefined}
              data-testid={`settings-tab-${value}`}
              onClick={() => setTab(value)}
              className={`flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2 text-start text-sm transition-colors ${tab === value ? 'lit' : 'text-ink-400 hover:bg-ink-850 hover:text-ink-100'}`}
            >
              <span className={tab === value ? 'text-signal' : ''}>{TAB_ICON[value]}</span>
              {t(`settings.tab.${value}`)}
            </button>
          ))}
        </nav>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-5">
          <Panel />
        </div>
      </div>
      <ModalFooter status={saveFailed ? <span className="text-red-400">{t('settings.saveFailed')}</span> : t('settings.saved')}>
        <Button variant="primary" onClick={onClose}>
          {t('settings.done')}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
