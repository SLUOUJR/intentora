import { useMemo, useState } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { findPage, useEditor } from '../../store/projectStore';
import { applyPalette, createPalette, dominantColor, HARMONIES, hexToOklch, type Harmony, type PaletteMode } from '../../studio/palette';
import { Button, ColorInput, SelectInput } from '../controls';
import { icons } from '../icons';
import { ModalFooter } from '../Modal';
import { Choice } from '../settings/fields';
import { PagePreview } from './PagePreview';

const SAMPLE_SIZE = 96;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

async function colorFromImage(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file, { resizeWidth: SAMPLE_SIZE, resizeHeight: SAMPLE_SIZE });
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context ? dominantColor(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data) : null;
}

export function ColorsTab({ onDone }: { onDone: () => void }) {
  const t = useT();
  const project = useEditor((state) => state.project);
  const activePageId = useEditor((state) => state.activePageId);
  const viewport = useEditor((state) => state.viewport);
  const [seed, setSeed] = useState(project.tokens.colors.accent);
  const [mode, setMode] = useState<PaletteMode>(() => (hexToOklch(project.tokens.colors.background).l < 0.5 ? 'dark' : 'light'));
  const [harmony, setHarmony] = useState<Harmony>('complement');
  const [error, setError] = useState<MessageKey | null>(null);
  const palette = useMemo(() => createPalette(seed, mode, harmony), [seed, mode, harmony]);
  const preview = useMemo(() => {
    const draft = structuredClone(project);
    applyPalette(draft, palette);
    return draft;
  }, [project, palette]);
  const page = findPage(preview, activePageId);
  const adjusted = Math.abs(hexToOklch(seed).l - hexToOklch(palette.primary).l) > 0.02;

  const readImage = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError('colors.imageFailed');
      return;
    }
    try {
      const color = await colorFromImage(file);
      setError(color ? null : 'colors.imageGray');
      if (color) setSeed(color);
    } catch {
      // Browsers throw different errors for unreadable images; the advice is the same.
      setError('colors.imageFailed');
    }
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 max-lg:flex-col max-lg:overflow-y-auto">
        <div className="flex flex-col gap-5 p-5 lg:w-80 lg:overflow-y-auto">
          <ColorInput label={t('colors.seed')} value={seed} onChange={(value) => value && setSeed(value)} />
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-ink-600 px-3 py-3 text-sm text-ink-300 focus-within:border-ink-400 hover:border-ink-400 hover:text-ink-100">
            {icons.image}
            {t('colors.fromImage')}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" data-testid="palette-image" onChange={(event) => void readImage(event.target.files?.[0])} />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {t(error)}
            </p>
          )}
          <Choice
            label={t('colors.mode')}
            value={mode}
            options={[
              { value: 'dark', label: t('colors.dark') },
              { value: 'light', label: t('colors.light') },
            ]}
            onChange={setMode}
            testIdPrefix="palette"
          />
          <SelectInput label={t('colors.harmony')} value={harmony} options={HARMONIES.map((value) => ({ value, label: t(`harmony.${value}`) }))} onChange={setHarmony} />
          <ul className="grid grid-cols-2 gap-2">
            {(Object.keys(palette) as (keyof typeof palette)[]).map((name) => (
              <li key={name} className="flex items-center gap-2 text-xs">
                <span className="size-7 shrink-0 rounded-md border border-ink-600" style={{ background: palette[name] }} />
                <span>
                  <span className="block text-ink-200">{t(`color.${name}`)}</span>
                  <span dir="ltr" className="font-mono text-ink-500 uppercase">
                    {palette[name]}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 flex-1 overflow-y-auto bg-ink-950 p-5">
          <PagePreview
            elements={page.elements}
            viewport={viewport}
            height={page.canvasHeight[viewport]}
            direction={project.siteDirection}
            tokens={preview.tokens}
            className={`mx-auto rounded-lg border border-ink-800 ${viewport === 'mobile' ? 'max-w-72' : ''}`}
          />
        </div>
      </div>
      <ModalFooter status={t(adjusted ? 'colors.adjusted' : 'colors.readable')}>
        <Button
          variant="primary"
          testId="apply-palette"
          onClick={() => {
            useEditor.getState().mutate((draft) => applyPalette(draft, palette));
            onDone();
          }}
        >
          {t('colors.apply')}
        </Button>
      </ModalFooter>
    </>
  );
}
