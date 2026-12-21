import { useT } from '../../i18n';
import {
  ANIMATIONS,
  APPEAR_TRIGGERS,
  CLICK_ACTIONS,
  CLICK_EFFECTS,
  EASINGS,
  HOVER_EFFECTS,
  type Behavior,
  type CanvasElement,
} from '../../model/schema';
import { useEditor } from '../../store/projectStore';
import { NumberInput, Section, SelectInput, TextInput } from '../controls';

export function BehaviorPanel({ element }: { element: CanvasElement }) {
  const t = useT();
  const pages = useEditor((state) => state.project.pages);
  const activePageId = useEditor((state) => state.activePageId);
  const { updateElement } = useEditor.getState();
  const { appear, animation, hover, click, states, notes } = element.behavior;
  const edit = (key: string, recipe: (behavior: Behavior) => void) =>
    updateElement(element.id, (draft) => recipe(draft.behavior), `${element.id}:behavior:${key}`);

  const needsTarget = click.action === 'openModal' || click.action === 'toggle' || click.action === 'submit' || click.action === 'scrollTo' || click.action === 'externalLink';

  return (
    <div data-testid="behavior-panel">
      <Section title={t('behavior.appear')}>
        <SelectInput
          label={t('behavior.trigger')}
          value={appear.trigger}
          options={APPEAR_TRIGGERS.map((value) => ({ value, label: t(`appear.${value}`) }))}
          onChange={(value) => edit('trigger', (draft) => void (draft.appear.trigger = value))}
        />
        {appear.trigger === 'afterDelay' && (
          <NumberInput label={t('behavior.delay')} value={appear.delayMs} min={0} max={60000} step={100} onChange={(value) => edit('delay', (draft) => void (draft.appear.delayMs = value))} />
        )}
        {appear.trigger === 'onEvent' && (
          <TextInput label={t('behavior.event')} value={appear.event} placeholder={t('behavior.eventPlaceholder')} onChange={(value) => edit('event', (draft) => void (draft.appear.event = value))} />
        )}
      </Section>

      <Section title={t('behavior.animation')}>
        <SelectInput
          label={t('behavior.animationType')}
          value={animation.type}
          options={ANIMATIONS.map((value) => ({ value, label: t(`animation.${value}`) }))}
          onChange={(value) => edit('animation', (draft) => void (draft.animation.type = value))}
        />
        {animation.type !== 'none' && (
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label={t('behavior.duration')} value={animation.durationMs} min={0} max={60000} step={50} onChange={(value) => edit('duration', (draft) => void (draft.animation.durationMs = value))} />
            <SelectInput
              label={t('behavior.easing')}
              value={animation.easing}
              options={EASINGS.map((value) => ({ value, label: t(`easing.${value}`) }))}
              onChange={(value) => edit('easing', (draft) => void (draft.animation.easing = value))}
            />
          </div>
        )}
      </Section>

      <Section title={t('behavior.hover')}>
        <SelectInput
          label={t('behavior.hoverEffect')}
          value={hover.effect}
          options={HOVER_EFFECTS.map((value) => ({ value, label: t(`hover.${value}`) }))}
          onChange={(value) => edit('hover', (draft) => void (draft.hover.effect = value))}
        />
        <TextInput label={t('behavior.hoverNote')} value={hover.note} onChange={(value) => edit('hoverNote', (draft) => void (draft.hover.note = value))} />
      </Section>

      <Section title={t('behavior.click')}>
        <SelectInput
          label={t('behavior.clickAction')}
          value={click.action}
          options={CLICK_ACTIONS.map((value) => ({ value, label: t(`click.${value}`) }))}
          onChange={(value) => edit('click', (draft) => void (draft.click.action = value))}
        />
        {click.action === 'navigate' && (
          <SelectInput
            label={t('behavior.clickTargetPage')}
            value={click.targetPageId ?? ''}
            options={[
              { value: '', label: t('behavior.choosePage') },
              ...pages.filter((page) => page.id !== activePageId).map((page) => ({ value: page.id, label: `${page.name} (${page.path})` })),
            ]}
            onChange={(value) => edit('targetPage', (draft) => void (draft.click.targetPageId = value || null))}
          />
        )}
        {needsTarget && (
          <TextInput
            label={t('behavior.clickTarget')}
            value={click.target}
            placeholder={t('behavior.clickTargetPlaceholder')}
            onChange={(value) => edit('target', (draft) => void (draft.click.target = value))}
          />
        )}
        <SelectInput
          label={t('behavior.clickEffect')}
          value={click.effect}
          options={CLICK_EFFECTS.map((value) => ({ value, label: t(`clickEffect.${value}`) }))}
          onChange={(value) => edit('clickEffect', (draft) => void (draft.click.effect = value))}
        />
      </Section>

      <Section title={t('behavior.states')}>
        <TextInput label={t('behavior.stateEmpty')} value={states.empty} placeholder={t('behavior.statePlaceholder')} onChange={(value) => edit('empty', (draft) => void (draft.states.empty = value))} />
        <TextInput label={t('behavior.stateLoading')} value={states.loading} placeholder={t('behavior.statePlaceholder')} onChange={(value) => edit('loading', (draft) => void (draft.states.loading = value))} />
        <TextInput label={t('behavior.stateError')} value={states.error} placeholder={t('behavior.statePlaceholder')} onChange={(value) => edit('error', (draft) => void (draft.states.error = value))} />
      </Section>

      <Section title={t('behavior.notes')}>
        <TextInput
          label={t('behavior.notes')}
          value={notes}
          multiline
          maxLength={4000}
          placeholder={t('behavior.notesPlaceholder')}
          onChange={(value) => edit('notes', (draft) => void (draft.notes = value))}
        />
      </Section>
    </div>
  );
}
