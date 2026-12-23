import { Group, Layer, Rect, Stage } from 'react-konva';
import { useT } from '../../i18n';
import { fontSizeFor, SCREEN_HEIGHT, VIEWPORT_WIDTH, type Viewport } from '../../model/schema';
import { useActivePage, useEditor } from '../../store/projectStore';
import { useUi } from '../../store/uiStore';
import { icons } from '../icons';
import { ElementNode } from './ElementNode';
import { useFontVersion } from './fonts';

const WIDTH: Record<Viewport, number> = { desktop: 208, mobile: 124 };
const ignore = () => undefined;

// The first screen of the other device, live, while this one is being edited.
export function Companion() {
  const t = useT();
  const project = useEditor((state) => state.project);
  const page = useActivePage();
  const viewport: Viewport = useEditor((state) => state.viewport) === 'desktop' ? 'mobile' : 'desktop';
  const open = useUi((state) => state.companion);
  const toggle = useUi((state) => state.toggleCompanion);
  const fontVersion = useFontVersion();
  const scale = WIDTH[viewport] / VIEWPORT_WIDTH[viewport];
  const height = Math.round(SCREEN_HEIGHT[viewport] * scale);
  return (
    <section className="shrink-0 border-t border-ink-800 p-3" data-testid="companion">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-2 rounded-lg px-1 text-start text-[13px]">
        <span className="font-medium text-ink-200">{t(viewport === 'mobile' ? 'topbar.mobile' : 'topbar.desktop')}</span>
        {viewport === 'mobile' && <span className="truncate text-xs text-ink-400">{t(page.mobileLayout === 'auto' ? 'canvas.followsDesktop' : 'canvas.editedSeparately')}</span>}
        <span className="ms-auto text-ink-400">{open ? icons.chevronDown : icons.chevronUp}</span>
      </button>
      {open && (
        <button
          type="button"
          onClick={() => useEditor.getState().setViewport(viewport)}
          aria-label={t(viewport === 'mobile' ? 'canvas.openMobile' : 'canvas.openDesktop')}
          className="mx-auto mt-2.5 block overflow-hidden rounded-xl ring-1 ring-ink-600 transition-shadow hover:ring-2 hover:ring-signal"
          style={{ width: WIDTH[viewport], height, maxHeight: '26vh' }}
          dir="ltr"
        >
          <Stage width={WIDTH[viewport]} height={height} listening={false}>
            <Layer>
              <Group scaleX={scale} scaleY={scale}>
                <Rect width={VIEWPORT_WIDTH[viewport]} height={SCREEN_HEIGHT[viewport]} fill={project.tokens.colors.background} />
                {page.elements.map((element) => {
                  const frame = element.frames[viewport];
                  return (
                    frame && (
                      <ElementNode
                        key={element.id}
                        element={element}
                        frame={frame}
                        fontSize={fontSizeFor(element.style, viewport)}
                        tokens={project.tokens}
                        fontVersion={fontVersion}
                        direction={project.siteDirection}
                        uiDirection={project.siteDirection}
                        siteWidth={VIEWPORT_WIDTH[viewport]}
                        zoom={scale}
                        selected={false}
                        componentLabel={null}
                        hasBehavior={false}
                        draggable={false}
                        registerNode={ignore}
                        onPointerDown={ignore}
                        onDragStart={ignore}
                        onDragMove={ignore}
                        onDragEnd={ignore}
                        onTransformEnd={ignore}
                        onEditText={ignore}
                        preview={null}
                      />
                    )
                  );
                })}
              </Group>
            </Layer>
          </Stage>
        </button>
      )}
    </section>
  );
}
