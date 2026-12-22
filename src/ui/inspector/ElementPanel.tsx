import { useState } from 'react';
import { useT } from '../../i18n';
import { applyComponent, suggestComponent } from '../../model/components';
import { COMPONENT_TYPES, FONT_WEIGHTS, fontSizeFor, SHADOWS, TEXT_ALIGNS, VIEWPORT_WIDTH, VIEWPORTS, type CanvasElement, type Frame } from '../../model/schema';
import { findPage, useEditor } from '../../store/projectStore';
import { Button, ColorInput, NumberInput, Section, SelectInput, TextInput } from '../controls';
import { fitText, fitTextFrame } from '../canvas/text';
import { icons } from '../icons';
import { ArrangePanel } from './ArrangePanel';

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function readImage(file: File): Promise<string | null> {
  if (!IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_BYTES) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(reader.result) ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function SuggestionBanner({ element }: { element: CanvasElement }) {
  const t = useT();
  const viewport = useEditor((state) => state.viewport);
  const dismissed = useEditor((state) => state.dismissedSuggestions.includes(element.id));
  const canvasHeight = useEditor((state) => findPage(state.project, state.activePageId).canvasHeight[viewport]);
  const tokens = useEditor((state) => state.project.tokens);
  const { updateElement, dismissSuggestion } = useEditor.getState();
  const suggestion = dismissed ? null : suggestComponent(element, viewport, canvasHeight);
  if (!suggestion) return null;

  return (
    <div className="mx-4 mt-4 flex items-center gap-3 rounded-lg border border-signal/30 bg-signal/10 px-3 py-2.5" data-testid="suggestion">
      <span className="text-signal">{icons.sparkle}</span>
      <p className="flex-1 text-sm text-ink-100">{t('suggest.title', { component: t(`component.${suggestion}`) })}</p>
      <button type="button" className="text-xs text-ink-300 hover:text-ink-100" onClick={() => dismissSuggestion(element.id)}>
        {t('suggest.dismiss')}
      </button>
      <button
        type="button"
        className="foil rounded-lg px-2.5 py-1 text-xs font-semibold"
        data-testid="apply-suggestion"
        onClick={() => updateElement(element.id, (draft) => applyComponent(draft, suggestion, tokens))}
      >
        {t('suggest.apply')}
      </button>
    </div>
  );
}

export function ElementPanel({ element }: { element: CanvasElement }) {
  const t = useT();
  const viewport = useEditor((state) => state.viewport);
  const tokens = useEditor((state) => state.project.tokens);
  const { updateElement, setFrame, setVisibility } = useEditor.getState();
  const [imageError, setImageError] = useState(false);
  const frame = element.frames[viewport];
  const edit = (key: string, recipe: (draft: CanvasElement) => void) => updateElement(
      element.id,
      (draft) => {
        recipe(draft);
        fitText(draft, tokens);
      },
      `${element.id}:${key}`,
    );
  const updateFrame = (patch: Partial<Frame>) => frame && setFrame(element.id, fitTextFrame(element, { ...frame, ...patch }, viewport, tokens), `${element.id}:frame`);
  const { style } = element;
  const isPaintable = element.shape === 'rect' || element.shape === 'image';
  const showsText = element.shape !== 'image' && element.shape !== 'line';

  return (
    <>
      <SuggestionBanner element={element} />
      <Section title={t('inspector.element')}>
        <TextInput label={t('inspector.name')} value={element.name} placeholder={t('inspector.namePlaceholder')} onChange={(value) => edit('name', (draft) => void (draft.name = value))} />
        <SelectInput
          label={t('inspector.component')}
          value={element.component}
          options={COMPONENT_TYPES.map((value) => ({ value, label: t(`component.${value}`) }))}
          onChange={(value) => updateElement(element.id, (draft) => applyComponent(draft, value, tokens))}
        />
        {showsText && (
          <TextInput
            inputId="element-text-input"
            label={t('inspector.text')}
            value={element.text}
            multiline
            maxLength={4000}
            onChange={(value) => edit('text', (draft) => void (draft.text = value))}
          />
        )}
      </Section>

      <Section title={t('inspector.geometry')}>
        <div className="flex flex-col gap-2">
          {VIEWPORTS.map((candidate) => (
            <label key={candidate} className="flex cursor-pointer items-center gap-2 text-sm text-ink-200">
              <input
                type="checkbox"
                className="size-4 accent-signal"
                checked={Boolean(element.frames[candidate])}
                onChange={(event) => setVisibility(element.id, candidate, event.target.checked)}
              />
              {t('inspector.visibleOn', { viewport: t(candidate === 'desktop' ? 'topbar.desktop' : 'topbar.mobile') })}
            </label>
          ))}
        </div>
        {frame && (
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="X" value={frame.x} min={0} max={VIEWPORT_WIDTH[viewport]} onChange={(x) => updateFrame({ x })} />
            <NumberInput label="Y" value={frame.y} min={0} max={20000} onChange={(y) => updateFrame({ y })} />
            <NumberInput label="W" value={frame.width} min={1} max={VIEWPORT_WIDTH[viewport]} onChange={(width) => updateFrame({ width })} />
            {/* A text box is as tall as its words. */}
            {element.shape !== 'text' && <NumberInput label="H" value={frame.height} min={1} max={20000} onChange={(height) => updateFrame({ height })} />}
          </div>
        )}
      </Section>

      <ArrangePanel />

      <Section title={t('inspector.look')}>
        {element.shape === 'rect' && (
          <ColorInput label={t('inspector.fill')} value={element.style.fill} noneLabel={t('inspector.none')} onChange={(value) => edit('fill', (draft) => void (draft.style.fill = value))} />
        )}
        {element.shape === 'rect' && style.fill && (
          <>
            <ColorInput
              label={t('inspector.gradient')}
              value={style.gradient?.to ?? null}
              noneLabel={t('inspector.none')}
              onChange={(to) => edit('gradient', (draft) => void (draft.style.gradient = to ? { to, angle: draft.style.gradient?.angle ?? 135 } : null))}
            />
            {style.gradient && (
              <NumberInput label={t('inspector.gradientAngle')} value={style.gradient.angle} min={0} max={360} onChange={(angle) => edit('gradientAngle', (draft) => {
                  if (draft.style.gradient) draft.style.gradient.angle = angle;
                })} />
            )}
          </>
        )}
        {element.shape !== 'text' && (
          <ColorInput label={t('inspector.stroke')} value={element.style.stroke} noneLabel={t('inspector.none')} onChange={(value) => edit('stroke', (draft) => void (draft.style.stroke = value))} />
        )}
        {showsText && (
          <>
            <ColorInput label={t('inspector.textColor')} value={element.style.textColor} onChange={(value) => value && edit('textColor', (draft) => void (draft.style.textColor = value))} />
            {viewport === 'mobile' ? (
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <NumberInput
                    label={t('inspector.fontSizeMobile')}
                    value={fontSizeFor(element.style, 'mobile')}
                    min={6}
                    max={400}
                    onChange={(value) => edit('fontSize', (draft) => void (draft.style.mobileFontSize = value))}
                  />
                </div>
                {element.style.mobileFontSize !== null && (
                  <button type="button" className="h-8 shrink-0 rounded-md px-2 text-xs text-ink-400 hover:bg-ink-800 hover:text-ink-100" onClick={() => edit('fontSize', (draft) => void (draft.style.mobileFontSize = null))}>
                    {t('inspector.sameAsDesktop')}
                  </button>
                )}
              </div>
            ) : (
              <NumberInput label={t('inspector.fontSize')} value={element.style.fontSize} min={6} max={400} onChange={(value) => edit('fontSize', (draft) => void (draft.style.fontSize = value))} />
            )}
            <div className="grid grid-cols-2 gap-2">
              <SelectInput
                label={t('inspector.fontWeight')}
                value={String(style.fontWeight ?? 'auto')}
                options={[{ value: 'auto', label: t('settings.auto') }, ...FONT_WEIGHTS.map((weight) => ({ value: String(weight), label: t(`weight.${weight}`) }))]}
                onChange={(value) => edit('fontWeight', (draft) => void (draft.style.fontWeight = FONT_WEIGHTS.find((weight) => String(weight) === value) ?? null))}
              />
              <SelectInput
                label={t('inspector.textAlign')}
                value={style.textAlign}
                options={TEXT_ALIGNS.map((value) => ({ value, label: t(`textAlign.${value}`) }))}
                onChange={(value) => edit('textAlign', (draft) => void (draft.style.textAlign = value))}
              />
            </div>
            <NumberInput label={t('inspector.lineHeight')} value={style.lineHeight} min={0.8} max={3} step={0.05} onChange={(value) => edit('lineHeight', (draft) => void (draft.style.lineHeight = value))} />
          </>
        )}
        {isPaintable && (
          <NumberInput label={t('inspector.radius')} value={element.style.radius} min={0} max={1000} onChange={(value) => edit('radius', (draft) => void (draft.style.radius = value))} />
        )}
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label={t('inspector.opacity')} value={style.opacity} min={0} max={100} onChange={(value) => edit('opacity', (draft) => void (draft.style.opacity = value))} />
          {isPaintable && (
            <SelectInput label={t('inspector.shadow')} value={style.shadow} options={SHADOWS.map((value) => ({ value, label: t(`shadow.${value}`) }))} onChange={(value) => edit('shadow', (draft) => void (draft.style.shadow = value))} />
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(tokens.colors).map(([name, value]) => (
            <button
              key={name}
              type="button"
              title={t(`color.${name as keyof typeof tokens.colors}`)}
              aria-label={t(`color.${name as keyof typeof tokens.colors}`)}
              className="size-6 rounded-md border border-ink-600 transition-transform hover:scale-110"
              style={{ background: value }}
              onClick={() =>
                edit('swatch', (draft) => {
                  if (draft.shape === 'text') draft.style.textColor = value;
                  else if (draft.shape === 'rect') draft.style.fill = value;
                  else draft.style.stroke = value;
                })
              }
            />
          ))}
        </div>
      </Section>

      {element.shape === 'image' && (
        <Section title={t('inspector.image')}>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-ink-600 px-3 text-sm font-medium text-ink-100 hover:border-ink-400 hover:bg-ink-800">
              {icons.upload}
              {t('inspector.uploadImage')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  void readImage(file).then((data) => {
                    setImageError(!data);
                    if (data) updateElement(element.id, (draft) => void (draft.imageData = data));
                  });
                }}
              />
            </label>
            {element.imageData && <Button onClick={() => updateElement(element.id, (draft) => void (draft.imageData = null))}>{t('inspector.removeImage')}</Button>}
          </div>
          {imageError && <p className="text-xs text-red-400">{t('inspector.imageRejected')}</p>}
        </Section>
      )}
    </>
  );
}
