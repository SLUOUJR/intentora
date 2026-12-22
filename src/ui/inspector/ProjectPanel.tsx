import { useT } from '../../i18n';
import { SITE_DIRECTIONS, type DesignTokens } from '../../model/schema';
import { SUGGESTED_FONTS } from '../../site/fonts';
import { findPage, useEditor } from '../../store/projectStore';
import { Button, ColorInput, NumberInput, Section, SelectInput, TextInput } from '../controls';
import { icons } from '../icons';

const PATH_PATTERN = /^\/[A-Za-z0-9\-_/]*$/;

export function PagePanel() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const viewport = useEditor((state) => state.viewport);
  const { mutate, deletePage, matchDesktop, setPageHeight } = useEditor.getState();
  const page = findPage(project, activePageId);
  const edit = (key: string, recipe: (draft: typeof page) => void) =>
    mutate((draft) => recipe(findPage(draft, activePageId)), `${activePageId}:${key}`);

  return (
    <Section
      title={t('inspector.page')}
      action={
        project.pages.length > 1 ? (
          <button type="button" className="text-ink-400 hover:text-red-400" title={t('pages.delete')} aria-label={t('pages.delete')} onClick={() => deletePage(page.id)}>
            {icons.trash}
          </button>
        ) : undefined
      }
    >
      <TextInput label={t('page.name')} value={page.name} required onChange={(value) => edit('name', (draft) => void (draft.name = value))} />
      <TextInput
        label={t('page.path')}
        value={page.path}
        dir="ltr"
        onChange={(value) => {
          const path = value.startsWith('/') ? value : `/${value}`;
          if (PATH_PATTERN.test(path)) edit('path', (draft) => void (draft.path = path));
        }}
      />
      <TextInput label={t('page.purpose')} value={page.purpose} multiline maxLength={4000} placeholder={t('page.purposePlaceholder')} onChange={(value) => edit('purpose', (draft) => void (draft.purpose = value))} />
      {(viewport === 'desktop' || page.mobileLayout === 'custom') && <NumberInput label={t('page.height')} value={page.canvasHeight[viewport]} min={200} max={20000} onChange={setPageHeight} />}
      <div className="flex flex-col gap-1.5" data-testid="mobile-layout">
        <p className="text-xs text-ink-300">{t('page.mobileLayout')}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className="me-auto text-ink-100">{t(page.mobileLayout === 'auto' ? 'canvas.followsDesktop' : 'canvas.editedSeparately')}</span>
          {page.mobileLayout === 'custom' && (
            <Button variant="outline" onClick={matchDesktop} testId="match-desktop">
              {t('page.matchDesktop')}
            </Button>
          )}
        </div>
        <p className="text-xs leading-relaxed text-ink-400">{t(page.mobileLayout === 'auto' ? 'page.mobileAutoHint' : 'page.mobileCustomHint')}</p>
      </div>
    </Section>
  );
}

export function ProjectPanel() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const { mutate } = useEditor.getState();
  const edit = (key: string, recipe: (draft: typeof project) => void) => mutate(recipe, `project:${key}`);
  const colorNames = Object.keys(project.tokens.colors) as (keyof DesignTokens['colors'])[];

  return (
    <>
      <Section title={t('inspector.project')}>
        <TextInput label={t('project.name')} value={project.name} required onChange={(value) => edit('name', (draft) => void (draft.name = value))} />
        <TextInput
          label={t('project.description')}
          value={project.description}
          multiline
          maxLength={4000}
          placeholder={t('project.descriptionPlaceholder')}
          onChange={(value) => edit('description', (draft) => void (draft.description = value))}
        />
        <div className="grid grid-cols-2 gap-2">
          <SelectInput
            label={t('project.siteLanguage')}
            value={project.siteLanguage}
            options={[
              { value: 'en', label: 'English' },
              { value: 'ar', label: 'العربية' },
              { value: 'fr', label: 'Français' },
              { value: 'es', label: 'Español' },
              { value: 'tr', label: 'Türkçe' },
              { value: 'ur', label: 'اردو' },
            ]}
            onChange={(value) =>
              edit('language', (draft) => {
                draft.siteLanguage = value;
                draft.siteDirection = value === 'ar' || value === 'ur' ? 'rtl' : 'ltr';
              })
            }
          />
          <SelectInput
            label={t('project.siteDirection')}
            value={project.siteDirection}
            options={SITE_DIRECTIONS.map((value) => ({ value, label: t(`direction.${value}`) }))}
            onChange={(value) => edit('direction', (draft) => void (draft.siteDirection = value))}
          />
        </div>
      </Section>

      <Section title={t('project.colors')}>
        <div className="grid grid-cols-2 gap-3">
          {colorNames.map((name) => (
            <ColorInput
              key={name}
              label={t(`color.${name}`)}
              value={project.tokens.colors[name]}
              onChange={(value) => value && edit(`color:${name}`, (draft) => void (draft.tokens.colors[name] = value))}
            />
          ))}
        </div>
      </Section>

      <Section title={t('project.fonts')}>
        <TextInput label={t('project.headingFont')} value={project.tokens.fonts.heading} dir="ltr" required suggestions={SUGGESTED_FONTS} onChange={(value) => edit('fontHeading', (draft) => void (draft.tokens.fonts.heading = value))} />
        <TextInput label={t('project.bodyFont')} value={project.tokens.fonts.body} dir="ltr" required suggestions={SUGGESTED_FONTS} onChange={(value) => edit('fontBody', (draft) => void (draft.tokens.fonts.body = value))} />
        <NumberInput label={t('project.radius')} value={project.tokens.radius} min={0} max={64} onChange={(value) => edit('radius', (draft) => void (draft.tokens.radius = value))} />
      </Section>
    </>
  );
}

