import { useEffect, useRef } from 'react';
import { fontWeightOf, textAlignOf, textDirectionOf } from '../../model/appearance';
import { fontSizeFor, HEADING_SIZE, type CanvasElement, type Frame, type Project, type Viewport } from '../../model/schema';
import { useT } from '../../i18n';
import { useEditor } from '../../store/projectStore';
import { canvasFont } from './fonts';
import { fitText } from './text';

interface TextEditorProps {
  element: CanvasElement;
  project: Project;
  viewport: Viewport;
  // Screen pixels, relative to the canvas.
  box: Frame;
  zoom: number;
  onDone: () => void;
}

// Sits exactly over the drawn text, so typing looks the same as the result.
export function TextEditor({ element, project, viewport, box, zoom, onDone }: TextEditorProps) {
  const t = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const { style } = element;
  const isText = element.shape === 'text';
  const lineHeight = fontSizeFor(style, viewport) * style.lineHeight * zoom;

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  // A shape centers its words; a textarea cannot, so the space above is worked out from its content.
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.paddingTop = '0px';
    field.style.height = '0px';
    const content = field.scrollHeight;
    field.style.height = `${Math.max(content, isText ? 0 : box.height)}px`;
    if (!isText) field.style.paddingTop = `${Math.max(0, (box.height - content) / 2)}px`;
  }, [element.text, box.height, box.width, lineHeight, isText]);

  return (
    <textarea
      ref={ref}
      value={element.text}
      maxLength={4000}
      aria-label={t('inspector.text')}
      data-testid="canvas-text-editor"
      dir={textDirectionOf(element.text, project.siteDirection)}
      className="absolute z-[5] m-0 resize-none overflow-hidden border-0 bg-transparent p-0 outline-2 outline-signal"
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        paddingInline: isText ? 0 : 12 * zoom,
        color: style.textColor,
        caretColor: style.textColor,
        fontFamily: canvasFont(project.tokens, style.fontSize >= HEADING_SIZE),
        fontWeight: fontWeightOf(style),
        fontSize: fontSizeFor(style, viewport) * zoom,
        lineHeight: `${lineHeight}px`,
        textAlign: textAlignOf(element, project.siteDirection),
      }}
      onChange={(event) => {
        const text = event.target.value;
        useEditor.getState().updateElement(
          element.id,
          (draft) => {
            draft.text = text;
            fitText(draft, project.tokens);
          },
          `${element.id}:text`,
        );
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' && !(event.key === 'Enter' && (event.ctrlKey || event.metaKey))) return;
        event.preventDefault();
        event.stopPropagation();
        onDone();
      }}
      onBlur={onDone}
    />
  );
}
